# 🔌 Multi-Tool Agent Backend API Dokümantasyonu

Bu doküman, frontend geliştiricilerin backend'e nasıl bağlanacağını ve istek atacağını açıklar.

---

## 📦 Backend Kurulumu

```bash
cd backend

# Virtual environment oluştur (opsiyonel ama önerilir)
python -m venv venv
venv\Scripts\activate  # Windows
# source venv/bin/activate  # Linux/Mac

# Bağımlılıkları yükle
pip install -r requirements.txt

# .env dosyasını oluştur
copy .env.example .env
# .env dosyasını düzenle ve API key'leri ekle

# Sunucuyu başlat
python main.py
# veya
uvicorn main:app --reload --port 8000
```

### Gerekli API Keyleri

1. **OPENAI_API_KEY**: [OpenAI Platform](https://platform.openai.com/api-keys) adresinden alın
2. **SERPER_API_KEY**: [Serper.dev](https://serper.dev) adresinden ücretsiz alın (Google Search için)

---

## 🌐 Endpoint'ler

### 1. REST API

| Endpoint | Method | Açıklama |
|----------|--------|----------|
| `/` | GET | API durum kontrolü |
| `/health` | GET | Sağlık kontrolü |
| `/ws` | WebSocket | Ana iletişim kanalı |

### 2. WebSocket Bağlantısı

**URL:** `ws://localhost:8000/ws`

Bu, frontend ile backend arasındaki ana iletişim kanalıdır. Tüm soru-cevap işlemleri buradan yapılır.

---

## 📡 WebSocket Kullanımı

### Bağlantı Kurma (JavaScript/React)

```javascript
// Basit bağlantı
const ws = new WebSocket('ws://localhost:8000/ws');

ws.onopen = () => {
    console.log('Bağlantı kuruldu!');
};

ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    console.log('Gelen mesaj:', data);
};

ws.onerror = (error) => {
    console.error('WebSocket hatası:', error);
};

ws.onclose = () => {
    console.log('Bağlantı kapandı');
};
```

### React Hook Örneği

```javascript
import { useState, useEffect, useCallback } from 'react';

function useWebSocket(url) {
    const [socket, setSocket] = useState(null);
    const [messages, setMessages] = useState([]);
    const [isConnected, setIsConnected] = useState(false);

    useEffect(() => {
        const ws = new WebSocket(url);

        ws.onopen = () => {
            setIsConnected(true);
            setSocket(ws);
        };

        ws.onmessage = (event) => {
            const data = JSON.parse(event.data);
            setMessages(prev => [...prev, data]);
        };

        ws.onclose = () => {
            setIsConnected(false);
        };

        return () => ws.close();
    }, [url]);

    const sendMessage = useCallback((message) => {
        if (socket && isConnected) {
            socket.send(JSON.stringify({ message }));
        }
    }, [socket, isConnected]);

    return { messages, sendMessage, isConnected };
}

export default useWebSocket;
```

### Hook Kullanımı

```javascript
function ChatComponent() {
    const { messages, sendMessage, isConnected } = useWebSocket('ws://localhost:8000/ws');
    const [input, setInput] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        sendMessage(input);
        setInput('');
    };

    return (
        <div>
            <div>Durum: {isConnected ? '🟢 Bağlı' : '🔴 Bağlı değil'}</div>
            
            <div className="messages">
                {messages.map((msg, i) => (
                    <div key={i} className={`message ${msg.type}`}>
                        {msg.content}
                    </div>
                ))}
            </div>

            <form onSubmit={handleSubmit}>
                <input 
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Sorunuzu yazın..."
                />
                <button type="submit">Gönder</button>
            </form>
        </div>
    );
}
```

---

## 📤 Mesaj Gönderme Formatı

Frontend'den backend'e mesaj gönderirken:

```json
{
    "message": "Kullanıcının sorusu buraya"
}
```

**Örnek:**
```javascript
ws.send(JSON.stringify({
    message: "Balıkesir'de hava durumu nasıl?"
}));
```

---

## 📥 Gelen Mesaj Tipleri

Backend'den gelen mesajlar şu formatta olacak:

```typescript
interface WebSocketMessage {
    type: "log" | "tool" | "answer" | "error";
    content: string;
}
```

### Mesaj Tipleri Detayı

| Type | Açıklama | Kullanım |
|------|----------|----------|
| `log` | Agent'ın düşünceleri | Gri/açık renk kutuda göster |
| `tool` | Araç kullanım bildirimi | İkon ile göster (🔧) |
| `answer` | Final cevap | Mavi/vurgulu kutuda göster |
| `error` | Hata mesajı | Kırmızı kutuda göster |

### Örnek Mesaj Akışı

Kullanıcı "Dolar kaç TL?" diye sorduğunda backend'den şu sırayla mesajlar gelir:

```json
{"type": "log", "content": "Soru alındı: Dolar kaç TL?"}
{"type": "log", "content": "🧠 Düşünüyorum..."}
{"type": "tool", "content": "🔧 Araç kullanılıyor: GoogleSearch"}
{"type": "log", "content": "📝 Sorgu: Dolar TL kuru güncel..."}
{"type": "log", "content": "✅ Araç sonucu: 1 Dolar = 34.25 TL..."}
{"type": "log", "content": "🧠 Düşünüyorum..."}
{"type": "answer", "content": "Güncel dolar kuru yaklaşık 34.25 TL civarındadır."}
```

---

## 🎨 Frontend Render Mantığı

```javascript
function renderMessage(msg) {
    switch (msg.type) {
        case 'log':
            return (
                <div className="bg-gray-100 text-gray-600 p-2 rounded my-1 text-sm">
                    {msg.content}
                </div>
            );
        
        case 'tool':
            return (
                <div className="bg-yellow-100 text-yellow-800 p-2 rounded my-1 text-sm font-medium">
                    {msg.content}
                </div>
            );
        
        case 'answer':
            return (
                <div className="bg-blue-500 text-white p-3 rounded-lg my-2">
                    {msg.content}
                </div>
            );
        
        case 'error':
            return (
                <div className="bg-red-100 text-red-600 p-2 rounded my-1">
                    ⚠️ {msg.content}
                </div>
            );
        
        default:
            return <div>{msg.content}</div>;
    }
}
```

---

## 🔧 Test Senaryoları

Backend'i test etmek için şu soruları kullanabilirsiniz:

| Soru | Beklenen Davranış |
|------|-------------------|
| "Dolar kaç TL?" | Google Search kullanır, güncel kuru döner |
| "Atatürk kimdir?" | Google Search kullanır, biyografi döner |
| "25 * 4 kaç eder?" | Calculator kullanır, 100 döner |
| "Balıkesir hava durumu" | Google Search kullanır, hava bilgisi döner |

---

## ⚠️ Hata Yönetimi

Frontend'de WebSocket bağlantı hatalarını yakalamak için:

```javascript
ws.onerror = (error) => {
    // Bağlantı hatası
    setMessages(prev => [...prev, {
        type: 'error',
        content: 'Sunucuya bağlanılamadı. Lütfen tekrar deneyin.'
    }]);
};

ws.onclose = (event) => {
    if (!event.wasClean) {
        // Beklenmedik kapanma
        setMessages(prev => [...prev, {
            type: 'error',
            content: 'Bağlantı koptu. Yeniden bağlanılıyor...'
        }]);
        // Yeniden bağlanma mantığı
        setTimeout(() => reconnect(), 3000);
    }
};
```

---

## 🚀 Hızlı Başlangıç Checklist

1. [ ] Backend'i başlat: `python main.py`
2. [ ] Browser'da `http://localhost:8000` açıp API durumunu kontrol et
3. [ ] WebSocket bağlantısını test et (Browser console veya Postman)
4. [ ] Frontend'de `useWebSocket` hook'u implement et
5. [ ] Mesaj gönderme/alma işlevini test et
6. [ ] Mesaj tipine göre farklı stiller uygula

---

## 📁 Proje Yapısı

```
multi-tool-agent/
├── backend/
│   ├── main.py          # FastAPI sunucusu + WebSocket endpoint
│   ├── agent.py         # LangChain Agent + Callback Handler
│   ├── requirements.txt # Python bağımlılıkları
│   ├── .env.example     # Örnek environment dosyası
│   └── .env             # Gerçek API key'ler (git'e eklemeyin!)
├── frontend/            # (Henüz oluşturulmadı)
├── roadmap.md
├── tasks.md
└── API_DOCUMENTATION.md # Bu dosya
```

---

## 💡 Notlar

- WebSocket bağlantısı sürekli açık kalır, her soru için yeniden bağlanmaya gerek yok
- Agent bazen uzun sürebilir (5-10 saniye), loading indicator gösterin
- `max_iterations=5` ile sonsuz döngü önlendi
- Türkçe karakterler sorunsuz çalışır (UTF-8)
