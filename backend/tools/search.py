"""
Google Search Tool - SerpAPI kullanarak internet araması yapar
"""

import os
from typing import Optional
from langchain_community.utilities import SerpAPIWrapper
from langchain_core.tools import tool


def create_google_search_tool() -> Optional[callable]:
    """
    Google Search tool'unu oluştur
    Returns None if SERPAPI_API_KEY is not set
    """
    serpapi_key = os.getenv("SERPAPI_API_KEY")
    
    if not serpapi_key:
        print("⚠️ SERPAPI_API_KEY bulunamadı, Google Search devre dışı!")
        return None
    
    search = SerpAPIWrapper()
    
    @tool
    def google_search(query: str) -> str:
        """İnternette arama yapmak için kullanılır. Güncel bilgiler, haberler, hava durumu gibi konularda kullanın."""
        return search.run(query)
    
    return google_search
