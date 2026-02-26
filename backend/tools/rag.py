"""
RAG (Retrieval Augmented Generation) - ChromaDB Vector DB tabanlı
PDF içeriğini chunk'layıp embedding ile vektör DB'de saklar
Semantic similarity search ile en alakalı parçaları döndürür
"""

from PyPDF2 import PdfReader
from langchain_core.tools import tool
from langchain_openai import OpenAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_chroma import Chroma
from io import BytesIO
from typing import Optional
import os
import shutil
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Vektör DB'leri saklamak için dizin
PERSIST_DIR = "/tmp/rag_vectordb"

# Session bazlı vector store'ları tutacak dict
_session_stores: dict[str, Chroma] = {}
_session_filenames: dict[str, list[str]] = {}  # Artık liste olarak birden fazla PDF

# Aktif session ID (WebSocket context'inden set edilecek)
_current_session_id: Optional[str] = None


def set_current_session(session_id: str):
    """Aktif session'ı set et (WebSocket bağlantısından çağrılır)"""
    global _current_session_id
    _current_session_id = session_id
    logger.info(f"Session set: {session_id}")


def get_current_session() -> Optional[str]:
    """Aktif session ID'yi döndür"""
    return _current_session_id


def _get_embeddings():
    """OpenAI Embeddings instance döndür"""
    return OpenAIEmbeddings(model="text-embedding-3-small")


def _get_collection_name(session_id: str) -> str:
    """Session için collection adı oluştur"""
    # ChromaDB collection adları sadece alfanümerik ve alt çizgi kabul eder
    clean_id = session_id.replace("-", "_")
    return f"rag_{clean_id}"


def load_pdf_to_vectordb(pdf_bytes: bytes, filename: str, session_id: str) -> str:
    """
    PDF'i chunk'layıp vektör DB'ye kaydet.
    Birden fazla PDF aynı session'a eklenebilir.
    
    Args:
        pdf_bytes: PDF dosyasının byte içeriği
        filename: Dosya adı
        session_id: WebSocket session ID
    
    Returns:
        Başarı/hata mesajı
    """
    try:
        # PDF'i oku
        reader = PdfReader(BytesIO(pdf_bytes))
        text_chunks = []
        
        for page_num, page in enumerate(reader.pages, 1):
            page_text = page.extract_text()
            if page_text:
                text_chunks.append(f"[{filename} - Sayfa {page_num}]\n{page_text}")
        
        if not text_chunks:
            return "PDF'den metin çıkarılamadı!"
        
        full_text = "\n\n".join(text_chunks)
        
        # Metni chunk'lara böl
        text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=1000,
            chunk_overlap=200,
            length_function=len,
            separators=["\n\n", "\n", " ", ""]
        )
        documents = text_splitter.create_documents([full_text])
        
        # Her chunk'a metadata ekle
        for i, doc in enumerate(documents):
            doc.metadata = {
                "source": filename,
                "chunk_index": i,
                "session_id": session_id
            }
        
        collection_name = _get_collection_name(session_id)
        persist_path = os.path.join(PERSIST_DIR, collection_name)
        
        # Mevcut vectorstore varsa üstüne ekle, yoksa yeni oluştur
        if session_id in _session_stores:
            # Mevcut store'a yeni dökümanları ekle
            vectorstore = _session_stores[session_id]
            vectorstore.add_documents(documents)
        else:
            # Yeni ChromaDB oluştur
            vectorstore = Chroma.from_documents(
                documents=documents,
                embedding=_get_embeddings(),
                persist_directory=persist_path,
                collection_name=collection_name
            )
            _session_stores[session_id] = vectorstore
        
        # Filename listesine ekle (eğer zaten yoksa)
        if session_id not in _session_filenames:
            _session_filenames[session_id] = []
        if filename not in _session_filenames[session_id]:
            _session_filenames[session_id].append(filename)
        
        total_pdfs = len(_session_filenames[session_id])
        logger.info(f"PDF yüklendi: {filename} ({len(documents)} chunk, toplam {total_pdfs} PDF, session: {session_id})")
        
        return f"PDF yüklendi: {filename} ({len(reader.pages)} sayfa, {len(documents)} chunk). Toplam {total_pdfs} PDF aktif."
        
    except Exception as e:
        logger.error(f"PDF yükleme hatası: {e}")
        return f"PDF yükleme hatası: {str(e)}"


def search_pdf(query: str, session_id: str, k: int = 4) -> list[str]:
    """
    PDF içeriğinde semantic search yap
    
    Args:
        query: Arama sorgusu
        session_id: WebSocket session ID
        k: Döndürülecek chunk sayısı
    
    Returns:
        En alakalı chunk'ların listesi
    """
    # Önce memory'deki store'u kontrol et
    if session_id in _session_stores:
        vectorstore = _session_stores[session_id]
    else:
        # Disk'ten yükle
        collection_name = _get_collection_name(session_id)
        persist_path = os.path.join(PERSIST_DIR, collection_name)
        
        if not os.path.exists(persist_path):
            return []
        
        vectorstore = Chroma(
            persist_directory=persist_path,
            embedding_function=_get_embeddings(),
            collection_name=collection_name
        )
        _session_stores[session_id] = vectorstore
    
    # Similarity search
    try:
        results = vectorstore.similarity_search(query, k=k)
        return [doc.page_content for doc in results]
    except Exception as e:
        logger.error(f"Search hatası: {e}")
        return []


def get_pdf_filename(session_id: str) -> Optional[list[str]]:
    """Session için yüklü PDF dosya adlarını döndür (liste olarak)"""
    return _session_filenames.get(session_id)


def clear_session_pdf(session_id: str):
    """Session'ın PDF verilerini temizle"""
    try:
        # Memory'den sil
        if session_id in _session_stores:
            del _session_stores[session_id]
        if session_id in _session_filenames:
            del _session_filenames[session_id]
        
        # Disk'ten sil
        collection_name = _get_collection_name(session_id)
        persist_path = os.path.join(PERSIST_DIR, collection_name)
        
        if os.path.exists(persist_path):
            shutil.rmtree(persist_path)
        
        logger.info(f"Session verileri temizlendi: {session_id}")
    except Exception as e:
        logger.error(f"Temizleme hatası: {e}")


# ============ AGENT TOOL ============

@tool
def rag(query: str) -> str:
    """
    Yüklenen PDF dosyasında arama yapar ve ilgili içeriği döndürür.
    Bu tool'u kullanıcı PDF hakkında bir soru sorduğunda kullan.
    Örnek: "PDF'de X konusu hakkında ne yazıyor?", "Belgede Y'nin tanımı nedir?", "PDF'i özetle"
    
    Args:
        query: PDF içinde aranacak konu veya soru
    
    Returns:
        En alakalı PDF içerikleri veya hata mesajı
    """
    session_id = get_current_session()
    
    if not session_id:
        return "Session bulunamadı. Lütfen tekrar bağlanın."
    
    filename = get_pdf_filename(session_id)
    if not filename:
        return "Henüz bir PDF yüklenmedi. Lütfen önce bir PDF dosyası yükleyin."
    
    # Genel sorgular için daha fazla chunk döndür
    general_keywords = ["özetle", "özet", "ne hakkında", "genel", "anlat", "açıkla", "tüm", "hepsi", "summary", "summarize", "overview"]
    query_lower = query.lower()
    
    # Eğer genel bir sorgu ise daha fazla chunk al
    k = 8 if any(kw in query_lower for kw in general_keywords) else 4
    
    # Semantic search yap
    results = search_pdf(query, session_id, k=k)
    
    if not results:
        return f"'{query}' ile ilgili içerik bulunamadı."
    
    # Sonuçları formatla
    formatted_results = []
    for i, content in enumerate(results, 1):
        formatted_results.append(f"**[Parça {i}]**\n{content}")
    
    return f"📄 **PDF: {filename}**\n\n" + "\n\n---\n\n".join(formatted_results)


# ============ LEGACY UYUMLULUK ============
# Eski API için wrapper fonksiyonlar (main.py ile uyumluluk)

def load_pdf_from_bytes(pdf_bytes: bytes, filename: str = "uploaded.pdf") -> str:
    """
    Legacy wrapper - session ID olmadan PDF yükle
    Session ID global _current_session_id'den alınır
    """
    session_id = get_current_session()
    if not session_id:
        session_id = "default"
        set_current_session(session_id)
    return load_pdf_to_vectordb(pdf_bytes, filename, session_id)


def get_pdf_content() -> Optional[str]:
    """Legacy wrapper - artık kullanılmıyor, None döner"""
    return None


def clear_pdf():
    """Legacy wrapper - aktif session'ın PDF'ini temizle"""
    session_id = get_current_session()
    if session_id:
        clear_session_pdf(session_id)