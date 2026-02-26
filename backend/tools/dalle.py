"""
DALL-E Image Generation Tool
OpenAI DALL-E 3 API kullanarak görsel oluşturur
"""

from langchain_community.tools.openai_dalle_image_generation import (
    OpenAIDALLEImageGenerationTool,
)
from langchain_community.utilities.dalle_image_generator import DallEAPIWrapper
from typing import Optional
import os

# Tool cache - sadece bir kere oluştur
_dalle_tool_cache: Optional[OpenAIDALLEImageGenerationTool] = None
_dalle_tool_initialized = False


def create_dalle_tool() -> Optional[OpenAIDALLEImageGenerationTool]:
    """
    DALL-E 3 tool'unu oluşturur (cache'li).
    OPENAI_API_KEY environment variable'ı gereklidir.
    
    DALL-E 3 özellikleri:
    - Max 4000 karakter prompt
    - Daha yüksek kalite
    - 1024x1024, 1024x1792 veya 1792x1024 boyutları
    """
    global _dalle_tool_cache, _dalle_tool_initialized
    
    # Zaten oluşturulduysa cache'den döndür
    if _dalle_tool_initialized:
        return _dalle_tool_cache
    
    api_key = os.getenv("OPENAI_API_KEY")
    
    if not api_key:
        print("⚠️ DALL-E: OPENAI_API_KEY bulunamadı, tool devre dışı")
        _dalle_tool_initialized = True
        return None
    
    try:
        # DALL-E 3 modeli kullan (max 4000 karakter prompt)
        api_wrapper = DallEAPIWrapper(
            model="dall-e-3",
            size="1024x1024",
            quality="hd",  # "standard" veya "hd"
        )
        _dalle_tool_cache = OpenAIDALLEImageGenerationTool(api_wrapper=api_wrapper)
        _dalle_tool_initialized = True
        print("✅ DALL-E 3 tool yüklendi")
        return _dalle_tool_cache
    except Exception as e:
        print(f"⚠️ DALL-E yüklenemedi: {e}")
        _dalle_tool_initialized = True
        return None

