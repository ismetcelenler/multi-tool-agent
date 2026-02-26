"""
Advanced Calculator Tool - Gelişmiş matematiksel hesaplamalar
Trigonometri, logaritma, faktöriyel ve daha fazlası
"""

import math
from langchain_core.tools import tool


# Güvenli eval için izin verilen fonksiyonlar
SAFE_MATH_FUNCTIONS = {
    # Temel
    "abs": abs,
    "round": round,
    "min": min,
    "max": max,
    "sum": sum,
    "pow": pow,
    
    # Trigonometri
    "sin": math.sin,
    "cos": math.cos,
    "tan": math.tan,
    "asin": math.asin,
    "acos": math.acos,
    "atan": math.atan,
    "atan2": math.atan2,
    "sinh": math.sinh,
    "cosh": math.cosh,
    "tanh": math.tanh,
    
    # Radyan/Derece dönüşümü
    "radians": math.radians,
    "degrees": math.degrees,
    
    # Logaritma ve üstel
    "log": math.log,      # Doğal logaritma (ln)
    "log10": math.log10,  # 10 tabanında logaritma
    "log2": math.log2,    # 2 tabanında logaritma
    "exp": math.exp,      # e^x
    
    # Kök ve üs
    "sqrt": math.sqrt,    # Karekök
    "cbrt": lambda x: x ** (1/3),  # Küpkök
    
    # Faktöriyel ve kombinasyon
    "factorial": math.factorial,
    "comb": math.comb,    # Kombinasyon C(n, k)
    "perm": math.perm,    # Permütasyon P(n, k)
    
    # Yuvarlama
    "floor": math.floor,
    "ceil": math.ceil,
    "trunc": math.trunc,
    
    # Diğer
    "gcd": math.gcd,      # En büyük ortak bölen
    "lcm": math.lcm,      # En küçük ortak kat
    "hypot": math.hypot,  # Hipotenüs
    
    # Sabitler
    "pi": math.pi,
    "e": math.e,
    "tau": math.tau,      # 2π
    "inf": math.inf,
}


@tool
def calculator(expression: str) -> str:
    """
    Gelişmiş matematiksel hesaplamalar için kullanılır.
    
    Desteklenen işlemler:
    - Temel: +, -, *, /, **, %, //
    - Trigonometri: sin, cos, tan, asin, acos, atan (radyan cinsinden)
    - Derece/Radyan: radians(45) -> 0.785, degrees(3.14) -> 180
    - Logaritma: log(x), log10(x), log2(x), exp(x)
    - Kök: sqrt(x), cbrt(x)
    - Faktöriyel: factorial(5) = 120
    - Kombinasyon: comb(5,2) = 10, perm(5,2) = 20
    - Sabitler: pi, e, tau
    
    Örnek kullanımlar:
    - "25 * 4" -> 100
    - "sqrt(144)" -> 12
    - "sin(radians(90))" -> 1.0
    - "log10(1000)" -> 3.0
    - "factorial(5)" -> 120
    - "2 ** 10" -> 1024
    - "(10 + 5) / 3" -> 5.0
    """
    try:
        # Güvenli eval namespace oluştur
        safe_namespace = {"__builtins__": {}}
        safe_namespace.update(SAFE_MATH_FUNCTIONS)
        
        # İfadeyi değerlendir
        result = eval(expression, safe_namespace)
        
        # Sonucu formatla
        if isinstance(result, float):
            # Çok küçük ondalık farkları temizle
            if result == int(result):
                return str(int(result))
            # Makul hassasiyet
            return f"{result:.10g}"
        
        return str(result)
        
    except ZeroDivisionError:
        return "Hata: Sıfıra bölme hatası"
    except ValueError as e:
        return f"Hata: Geçersiz değer - {str(e)}"
    except NameError as e:
        return f"Hata: Bilinmeyen fonksiyon veya değişken - {str(e)}"
    except SyntaxError:
        return "Hata: Geçersiz matematiksel ifade"
    except Exception as e:
        return f"Hesaplama hatası: {str(e)}"


# Test için
if __name__ == "__main__":
    test_expressions = [
        "25 * 4",
        "sqrt(144)",
        "sin(radians(90))",
        "cos(0)",
        "log10(1000)",
        "factorial(5)",
        "2 ** 10",
        "pi * 2",
        "comb(10, 3)",
        "hypot(3, 4)",
    ]
    
    print("🧮 Calculator Tool Test")
    print("-" * 40)
    for expr in test_expressions:
        result = calculator.invoke(expr)
        print(f"{expr:25} = {result}")
