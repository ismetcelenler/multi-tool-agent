"""
Tools package - Agent'ın kullanacağı tüm araçları içerir
Her tool ayrı bir modülde tanımlanır ve buradan export edilir
"""

from .search import create_google_search_tool
from .calculator import calculator
from .rag import (
    rag, 
    load_pdf_from_bytes, 
    load_pdf_to_vectordb,
    get_pdf_filename, 
    clear_pdf,
    clear_session_pdf,
    set_current_session,
    get_current_session,
    search_pdf
)
from .dalle import create_dalle_tool

__all__ = [
    "create_google_search_tool",
    "calculator",
    "rag",
    "load_pdf_from_bytes",
    "load_pdf_to_vectordb",
    "get_pdf_filename",
    "clear_pdf",
    "clear_session_pdf",
    "set_current_session",
    "get_current_session",
    "search_pdf",
    "create_dalle_tool",
]



def get_all_tools():
    """Tüm aktif tool'ları döndür"""
    tools = []
    
    # Google Search (API key varsa)
    google_search = create_google_search_tool()
    if google_search:
        tools.append(google_search)
    
    # Calculator (her zaman aktif)
    tools.append(calculator)
    
    # RAG - PDF okuma (her zaman aktif)
    tools.append(rag)

    # DALL-E (API key varsa)
    dalle_tool = create_dalle_tool()
    if dalle_tool:
        tools.append(dalle_tool)
    
    return tools
