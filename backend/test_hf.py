import asyncio
import os
import httpx

KEY = os.environ.get("GEMINI_API_KEY", "")

async def main():
    url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent"
    r = await httpx.AsyncClient(timeout=15.0).post(url,
        headers={"x-goog-api-key": KEY, "Content-Type": "application/json"},
        json={
            "content": {"parts": [{"text": "test embedding"}]},
            "outputDimensionality": 384
        })
    print(f"Status: {r.status_code}")
    if r.status_code == 200:
        values = r.json().get("embedding", {}).get("values", [])
        print(f"Dimension: {len(values)}")
        print("WORKING with 384 dims!")
    else:
        print(r.text[:300])

asyncio.run(main())
