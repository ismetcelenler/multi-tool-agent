"""
LangChain Agent - Google Search ve Hesaplama araçları ile
Streaming callback handler ile düşünceleri canlı iletir
LangChain 1.0+ uyumlu versiyon - Hafızalı (Memory)
"""

from typing import List, Tuple
from fastapi import WebSocket

from langchain.agents import create_agent
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage

# Tools'u ayrı modülden import et
from tools import get_all_tools
from tools.rag import get_pdf_filename, get_current_session
import logging

logging.basicConfig(level=logging.INFO)



def create_agent_instance():
    """LangChain Agent'ı oluştur (LangChain 1.0+ API)"""
    
    # OpenAI LLM
    llm = ChatOpenAI(
        model="gpt-3.5-turbo",
        temperature=0,
        streaming=True,
    )
    
    # Araçları modüler yapıdan al
    tools = get_all_tools()
    
    if not tools:
        raise ValueError("Hiçbir araç yüklenemedi! API key'leri kontrol edin.")
    
    # Yeni LangChain 1.0+ API ile agent oluştur
    agent = create_agent(llm, tools)
    
    return agent


async def run_agent_with_streaming(
    query: str, 
    websocket: WebSocket,
    message_history: List[Tuple[str, str]]
) -> Tuple[str, List[Tuple[str, str]]]:
    """
    Agent'ı çalıştır ve düşünceleri WebSocket'e stream et
    astream_events API'si ile gerçek streaming
    HAFIZALI: Önceki mesajları hatırlar
    
    Args:
        query: Kullanıcının sorusu
        websocket: WebSocket bağlantısı
        message_history: Önceki mesaj geçmişi [(role, content), ...]
    
    Returns:
        (final_answer, updated_message_history)
    """
    
    # Agent'ı oluştur
    agent = create_agent_instance()
    
    final_answer = ""
    dalle_image_url = None  # DALL-E URL'sini sakla
    
    try:
        # Başlangıç mesajı
        await websocket.send_json({
            "type": "log",
            "content": "🧠 Düşünüyorum..."
        })
        
        # Mesaj geçmişini LangChain formatına çevir
        messages = []
        
        # PDF yüklenmiş mi kontrol et ve sistem mesajı ekle
        session_id = get_current_session()
        pdf_filenames = get_pdf_filename(session_id) if session_id else None
        
        if pdf_filenames and len(pdf_filenames) > 0:
            pdf_list = ", ".join(pdf_filenames)
            system_prompt = f"""Sen yardımcı bir AI asistanısın. Kullanıcı şu PDF dosyalarını yükledi: {pdf_list}
            
Kullanıcı PDF'ler hakkında soru sorduğunda (özetle, ne hakkında, içeriği anlat, karşılaştır, vb.), MUTLAKA 'rag' aracını kullanarak PDF içeriğini ara.
PDF ile ilgili TÜM sorularda rag aracını kullan. Birden fazla PDF varsa hepsinde arama yapabilirsin.

Mevcut araçların:
- rag: PDF içeriğinde arama yapar (PDF ile ilgili TÜM sorular için bunu kullan)
- calculator: Matematiksel hesaplamalar
- google_search: Web'de arama
- openai_dalle: Görsel oluşturma"""
            messages.append(SystemMessage(content=system_prompt))
        
        for role, content in message_history:
            if role == "user":
                messages.append(HumanMessage(content=content))
            elif role == "assistant":
                messages.append(AIMessage(content=content))
        
        # Yeni kullanıcı mesajını ekle
        messages.append(HumanMessage(content=query))
        
        # astream_events ile gerçek zamanlı streaming
        async for event in agent.astream_events(
            {"messages": messages},
            version="v2"
        ):
            event_type = event.get("event", "")
            
            # LLM token streaming
            if event_type == "on_chat_model_stream":
                chunk = event.get("data", {}).get("chunk")
                if chunk and hasattr(chunk, "content") and chunk.content:
                    # Token token stream edebiliriz ama şimdilik sadece biriktiriyoruz
                    pass
            
            # Tool çağrısı başladığında
            elif event_type == "on_tool_start":
                tool_name = event.get("name", "Araç")
                tool_input = event.get("data", {}).get("input", {})
                
                # Tool input'u string'e çevir
                if isinstance(tool_input, dict):
                    input_str = str(list(tool_input.values())[0]) if tool_input else ""
                else:
                    input_str = str(tool_input)
                
                input_short = input_str[:80] + "..." if len(input_str) > 80 else input_str
                
                await websocket.send_json({
                    "type": "tool",
                    "content": f"🔧 Araç kullanılıyor: {tool_name}"
                })
                logging.info(f"Tool çağrısı: {tool_name}")
                await websocket.send_json({
                    "type": "log",
                    "content": f"📝 Sorgu: {input_short}"
                })
            
            # Tool sonucu döndüğünde
            elif event_type == "on_tool_end":
                tool_name = event.get("name", "")
                output = event.get("data", {}).get("output", "")
                # Output ToolMessage veya başka bir obje olabilir
                if hasattr(output, "content"):
                    output_str = str(output.content)
                else:
                    output_str = str(output)
                
                # DALL-E URL'sini yakala (https ile başlayan URL)
                if tool_name == "openai_dalle" and output_str.startswith("http"):
                    dalle_image_url = output_str.strip()
                    logging.info(f"DALL-E URL yakalandı: {dalle_image_url}")
                
                short_output = output_str[:150] + "..." if len(output_str) > 150 else output_str
                
                await websocket.send_json({
                    "type": "log",
                    "content": f"✅ Sonuç: {short_output}"
                })
                
                # Tekrar düşünüyor
                await websocket.send_json({
                    "type": "log",
                    "content": "🧠 Düşünüyorum..."
                })
            
            # Chain/Agent tamamlandığında
            elif event_type == "on_chain_end":
                output = event.get("data", {}).get("output", {})
                if isinstance(output, dict) and "messages" in output:
                    msgs = output["messages"]
                    if msgs:
                        last_msg = msgs[-1]
                        if hasattr(last_msg, "content"):
                            final_answer = last_msg.content
        
        # DALL-E URL'si varsa ve cevaba eklenmemişse, ekle
        if dalle_image_url and dalle_image_url not in final_answer:
            final_answer = f"{final_answer}\n\n{dalle_image_url}"
            logging.info(f"DALL-E URL cevaba eklendi")
        
        # Final cevabı gönder
        if final_answer:
            await websocket.send_json({
                "type": "answer",
                "content": final_answer
            })
        
        # Mesaj geçmişini güncelle
        updated_history = message_history.copy()
        updated_history.append(("user", query))
        updated_history.append(("assistant", final_answer))
        
        return final_answer, updated_history
        
    except Exception as e:
        error_msg = f"Agent çalıştırma hatası: {str(e)}"
        await websocket.send_json({
            "type": "error",
            "content": error_msg
        })
        raise


# Terminal testi için
if __name__ == "__main__":
    import asyncio
    from dotenv import load_dotenv
    
    load_dotenv()
    
    print("🤖 Agent Terminal Testi (Hafızalı)")
    print("-" * 40)
    
    # Basit test (WebSocket olmadan)
    agent = create_agent_instance()
    message_history = []
    
    while True:
        query = input("\n📝 Sorunuz (çıkmak için 'q'): ")
        if query.lower() == 'q':
            break
        
        try:
            # Mesaj geçmişini hazırla
            messages = []
            for role, content in message_history:
                if role == "user":
                    messages.append(HumanMessage(content=content))
                elif role == "assistant":
                    messages.append(AIMessage(content=content))
            messages.append(HumanMessage(content=query))
            
            result = agent.invoke({"messages": messages})
            final_message = result["messages"][-1].content if result.get("messages") else str(result)
            print(f"\n💡 Cevap: {final_message}")
            
            # Geçmişe ekle
            message_history.append(("user", query))
            message_history.append(("assistant", final_message))
            
        except Exception as e:
            print(f"\n❌ Hata: {e}")
