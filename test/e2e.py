import asyncio, json, sys
from playwright.async_api import async_playwright

URL = 'file:///home/claude/tezapp/dist/index.html'

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1366, 'height': 860}, accept_downloads=True)
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.goto(URL)
        await pg.wait_for_selector('.tez-metin')
        # Kaynak ekle: kitap
        await pg.click('[data-sag="kaynak"]')
        await pg.click('[data-komut="kaynak-yeni"]')
        m = pg.locator('.modal').last
        await m.locator('[data-y="soyad"]').fill('Centel')
        await m.locator('[data-y="ad"]').fill('Nur')
        await m.locator('[data-k="baslik"]').fill('Türk Ceza Hukuku')
        await m.locator('[data-k="baski"]').fill('12. Bası')
        await m.locator('[data-k="sehir"]').fill('İstanbul')
        await m.locator('[data-k="yil"]').fill('2024')
        print('ONIZLEME:', await m.locator('[data-onizleme]').inner_text())
        await m.locator('[data-kaydet]').click()
        # Karar yapıştır
        await pg.click('[data-komut="karar-yeni"]')
        await pg.wait_for_timeout(200)
        m = pg.locator('.modal').last
        await m.locator('[data-yapistir]').fill('T.C. YARGITAY 4. Ceza Dairesi Esas No: 2023/12345 Karar No: 2024/6789 Karar Tarihi: 5.3.2024')
        await m.locator('[data-ayristir]').click()
        await m.locator('[data-k="yayin"]').select_option('UYAP-Mevzuat')
        print('KARAR:', await m.locator('[data-onizleme]').inner_text())
        await m.locator('[data-kaydet]').click()
        # Metin yaz: GİRİŞ altındaki boş paragrafa
        await pg.evaluate("""() => { const e = window.__tez.editor; let pos=null; e.state.doc.descendants((n,p)=>{ if(pos===null && n.type.name==='paragraph') pos=p+1; }); e.commands.setTextSelection(pos); e.commands.focus(); }""")
        await pg.wait_for_timeout(150); await pg.keyboard.type('Öğretide bu konuda farklı görüşler ileri sürülmektedir')
        # dipnot 1
        await pg.click('[data-komut="dipnot"]')
        m = pg.locator('.modal').last
        await m.locator('[data-filtre]').fill('centel')
        await m.locator('[data-f="sayfa"]').fill('245')
        print('DN ONIZLEME:', await m.locator('[data-onizleme]').inner_text())
        await m.locator('[data-kaydet]').click()
        await pg.wait_for_timeout(150); await pg.keyboard.type('. Yargıtay da aynı yöndedir')
        await pg.click('[data-komut="dipnot"]')
        m = pg.locator('.modal').last
        await m.locator('[data-f="sourceId"]').select_option(index=2)
        await m.locator('[data-kalem-ekle]').click()
        await m.locator('.kalem').nth(1).locator('[data-f="sourceId"]').select_option(index=1)
        await m.locator('.kalem').nth(1).locator('[data-f="sayfa"]').fill('250')
        await m.locator('.kalem').nth(1).locator('[data-f="onEk"]').select_option('Ayrıca bkz.')
        print('DN2 ONIZLEME:', await m.locator('[data-onizleme]').inner_text())
        await m.locator('[data-kaydet]').click()
        await pg.wait_for_timeout(150); await pg.keyboard.type('. Bu cümle ham alıntıdır.')
        await pg.keyboard.down('Shift')
        for _ in range(25): await pg.keyboard.press('ArrowLeft')
        await pg.keyboard.up('Shift')
        await pg.click('[data-komut="ham"]')
        await pg.wait_for_timeout(1200)
        print('DIPNOTLAR:', await pg.locator('#dipnot-liste').inner_text() if await pg.locator('[data-sag="dipnot"]').count() else '')
        await pg.click('[data-sag="dipnot"]')
        print('DIPNOT PANELI:', await pg.locator('#dipnot-liste').inner_text())
        print('ISTAT:', (await pg.locator('#istatistik').inner_text()).replace('\n', ' | '))
        print('DURUM:', await pg.locator('#durum').inner_text())
        await pg.screenshot(path='/home/claude/tezapp/test/masa.png')
        # tez bilgileri
        await pg.click('[data-komut="bilgi"]')
        m = pg.locator('.modal').last
        await m.locator('[data-p="baslik"]').fill('Zincirleme Suç Kurumu')
        await m.locator('[data-p="yazar"]').fill('Ad SOYAD')
        await m.locator('[data-p="ozet"]').fill('Bu çalışmada zincirleme suç incelenmiştir.')
        await m.locator('[data-koner]').click()
        await m.locator('.butonlar [data-kapat]').click()
        # reload -> kalıcılık
        await pg.wait_for_timeout(1000)
        print('ONCE:', await pg.evaluate("()=>{let n=0; window.__tez.editor.state.doc.descendants(x=>{if(x.type.name==='dipnot')n++}); return [n, window.__tez.S.proje.baslik]}"))
        print('DB:', await pg.evaluate("()=>new Promise(r=>{const q=indexedDB.open('tez-masasi');q.onsuccess=()=>{const t=q.result.transaction('kv').objectStore('kv').get('proje');t.onsuccess=()=>{const v=t.result;let n=0;const g=x=>{if(x.type==='dipnot')n++;(x.content||[]).forEach(g)};g(v.doc);r([n,v.proje.baslik])}}})"))
        await pg.reload()
        await pg.wait_for_selector('.tez-metin')
        await pg.wait_for_timeout(500)
        print('SONRA:', await pg.evaluate("()=>{let n=0; window.__tez.editor.state.doc.descendants(x=>{if(x.type.name==='dipnot')n++}); return [n, window.__tez.S.proje.baslik]}"))
        print('YENIDEN ACILIS DIPNOT:', await pg.locator('sup.dn').count(), 'KALDIGIN:', await pg.locator('#kaldigin').inner_text())
        # Word
        await pg.click('[data-komut="word"]')
        await pg.wait_for_selector('.modal [data-e]')
        async with pg.expect_download() as dl:
            await pg.click('.modal [data-e]')
        d = await dl.value
        await d.save_as('/home/claude/tezapp/test/cikti.docx')
        print('WORD indirildi:', d.suggested_filename)
        # mobil
        mp = await ctx.new_page()
        await mp.set_viewport_size({'width': 390, 'height': 844})
        await mp.goto(URL)
        await mp.wait_for_selector('.tez-metin')
        await mp.wait_for_timeout(400)
        await mp.screenshot(path='/home/claude/tezapp/test/mobil.png')
        await mp.click('[data-mobil="kaynak"]')
        await mp.screenshot(path='/home/claude/tezapp/test/mobil-kaynak.png')
        print('HATALAR:', errs)
        await b.close()

asyncio.run(main())
