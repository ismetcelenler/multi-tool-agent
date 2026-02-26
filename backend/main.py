"""
Multi-Tool Agent Backend
FastAPI WebSocket sunucusu - Agent düşüncelerini canlı stream eder
HAFIZALI: Session başına konuşma geçmişi tutulur
VECTOR DB: ChromaDB ile semantic search
"""

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, UploadFile, File, Query
from fastapi.middleware.cors import CORSMiddleware
import json
import uuid
from agent import run_agent_with_streaming
from dotenv import load_dotenv
from typing import List, Tuple, Optional
from tools.rag import (
    load_pdf_to_vectordb, 
    get_pdf_filename, 
    clear_session_pdf,
    set_current_session
)

load_dotenv()

app = FastAPI(
    title="Multi-Tool Agent API",
    description="LangChain tabanlı Agent - WebSocket üzerinden canlı düşünce akışı (Hafızalı + Vector DB RAG)",
    version="2.0.0"
)

# CORS ayarları (Frontend bağlantısı için)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Prod'da frontend URL'i ile değiştirin
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Session bazlı PDF storage
_session_pdfs: dict[str, str] = {}  # session_id -> filename


@app.get("/")
async def root():
    """API durum kontrolü"""
    return {"status": "ok", "message": "Multi-Tool Agent Backend çalışıyor! (Vector DB RAG)"}


@app.get("/health")
async def health_check():
    """Sağlık kontrolü endpoint'i"""
    return {"status": "healthy"}


@app.post("/upload-pdf")
async def upload_pdf(
    file: UploadFile = File(...),
    session_id: Optional[str] = Query(None, description="WebSocket session ID")
):
    """
    PDF dosyası yükle
    Frontend'den multipart/form-data olarak gönderilir
    Session ID query param olarak alınır
    """
    if not file.filename.lower().endswith('.pdf'):
        return {"success": False, "message": "Sadece PDF dosyaları yüklenebilir!"}
    
    # Session ID yoksa default kullan
    if not session_id:
        session_id = "default"
    
    try:
        contents = await file.read()
        # Yeni vektör DB fonksiyonunu kullan
        set_current_session(session_id)
        result = load_pdf_to_vectordb(contents, file.filename, session_id)
        _session_pdfs[session_id] = file.filename
        return {"success": True, "message": result, "filename": file.filename}
    except Exception as e:
        return {"success": False, "message": f"Yükleme hatası: {str(e)}"}


@app.delete("/clear-pdf")
async def clear_pdf_endpoint(
    session_id: Optional[str] = Query(None, description="WebSocket session ID")
):
    """Yüklenen PDF'i temizle"""
    if not session_id:
        session_id = "default"
    
    clear_session_pdf(session_id)
    if session_id in _session_pdfs:
        del _session_pdfs[session_id]
    return {"success": True, "message": "PDF temizlendi"}


@app.get("/pdf-status")
async def pdf_status(
    session_id: Optional[str] = Query(None, description="WebSocket session ID")
):
    """Yüklü PDF durumunu kontrol et"""
    if not session_id:
        session_id = "default"
    
    filename = get_pdf_filename(session_id)
    if filename:
        return {"loaded": True, "filename": filename}
    return {"loaded": False, "filename": None}


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """
    Ana WebSocket endpoint'i - HAFIZALI + SESSION BAZLI RAG
    
    Kullanım:
    1. WebSocket bağlantısı aç: ws://localhost:8000/ws
    2. JSON mesajı gönder: {"message": "Sorunuz buraya"}
    3. Canlı yanıtları dinle
    4. Konuşma geçmişi session boyunca saklanır
    5. PDF yüklemek için session_id'yi kullanın
    
    Gelen Mesaj Tipleri:
    - {"type": "session_id", "content": "..."} -> Session ID bildirimi
    - {"type": "log", "content": "..."} -> Agent düşünceleri
    - {"type": "tool", "content": "..."} -> Araç kullanımı bildirimi
    - {"type": "answer", "content": "..."} -> Final cevap
    - {"type": "error", "content": "..."} -> Hata mesajı
    
    Özel Komutlar:
    - {"message": "/clear"} -> Konuşma geçmişini temizle
    """
    await websocket.accept()
    
    # Session için benzersiz ID oluştur
    session_id = str(uuid.uuid4())
    set_current_session(session_id)
    
    # Session için mesaj geçmişi - [(role, content), ...]
    message_history: List[Tuple[str, str]] = []
    
    # Bağlantı bildirimi - session ID'yi frontend'e gönder
    await websocket.send_json({
        "type": "session_id",
        "content": session_id
    })
    
    await websocket.send_json({
        "type": "log",
        "content": "🧠 Bağlantı kuruldu! Hafızam aktif - önceki mesajları hatırlıyorum. PDF yükleyerek belgeleriniz hakkında sorular sorabilirsiniz."
    })
    
    try:
        while True:
            # Kullanıcıdan mesaj bekle
            data = await websocket.receive_text()
            
            try:
                message_data = json.loads(data)
                user_message = message_data.get("message", "")
            except json.JSONDecodeError:
                # Düz metin olarak geldiyse
                user_message = data
            
            if not user_message.strip():
                await websocket.send_json({
                    "type": "error",
                    "content": "Boş mesaj gönderilemez!"
                })
                continue
            
            # Özel komutlar
            if user_message.strip().lower() == "/clear":
                message_history = []
                await websocket.send_json({
                    "type": "log",
                    "content": "🗑️ Hafıza temizlendi! Yeni bir sohbete başlayabilirsiniz."
                })
                continue
            
            # Kullanıcı mesajını echo et
            await websocket.send_json({
                "type": "log",
                "content": f"Soru alındı: {user_message}"
            })
            
            # Session'ı set et (her mesajda, multiprocessing için)
            set_current_session(session_id)
            
            # Agent'ı çalıştır ve düşünceleri stream et
            try:
                _, message_history = await run_agent_with_streaming(
                    user_message, 
                    websocket,
                    message_history
                )
            except Exception as e:
                await websocket.send_json({
                    "type": "error",
                    "content": f"Agent hatası: {str(e)}"
                })
                
    except WebSocketDisconnect:
        print(f"İstemci bağlantısı kesildi (session: {session_id})")
        # Session cleanup - vektör DB'yi temizle
        clear_session_pdf(session_id)
        if session_id in _session_pdfs:
            del _session_pdfs[session_id]
    except Exception as e:
        print(f"WebSocket hatası: {e}")
        # Hata durumunda da cleanup yap
        clear_session_pdf(session_id)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

