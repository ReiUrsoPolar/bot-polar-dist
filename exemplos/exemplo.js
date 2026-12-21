// exemplos/exemplo.js — um comando do bot que chama uma API (rota) e responde.
//
// COMO USAR
//   1. Copia este ficheiro para  src/plugins/exemplo.js  (a pasta já existe).
//   2. Reinicia o bot. No arranque aparece:  🔌 1 plugin(s): exemploapi
//   3. No WhatsApp:  !exemploapi Lisboa      (clima de uma cidade)
//                    !exemploapi dolar       (cotação do dólar em reais)
//
// Um plugin é UM ficheiro que exporta um objeto. O bot trata de tudo o resto:
// confirma se é grupo/admin/dono, aplica o cooldown e, se isto rebentar, avisa
// a pessoa e regista o erro — não derruba o bot.
//
// O QUE ESTE EXEMPLO ENSINA (os erros mais comuns ao fazer um comando com API):
//   · timeout       → sem ele, uma API lenta deixa o comando preso para sempre
//   · r.ok          → uma API pode responder 404/500 e fetch NÃO dá erro
//   · optional chaining (?.) → os campos do JSON nem sempre existem
//   · encodeURIComponent     → "São Paulo" com espaço/acento parte o URL
//   · nunca meter chaves de API no código → vão em config/apis.json
//   · responder SEMPRE (ok, vazio ou erro) → um comando mudo parece avariado

const SEGUNDOS = 10   // quanto esperar pela API antes de desistir

/** GET que devolve JSON, com prazo e verificação do estado. */
async function pedirJson(url) {
  const r = await fetch(url, {
    signal : AbortSignal.timeout(SEGUNDOS * 1000),
    headers: { 'User-Agent': 'PolarBot/1.0', Accept: 'application/json' },
  })
  if (!r.ok) throw new Error(`A API respondeu ${r.status}`)
  return r.json()
}

export default {
  comando  : ['exemploapi', 'apiexemplo'],   // o primeiro é o nome oficial
  descricao: 'Exemplo de comando com API: clima ou dólar',
  categoria: 'diversos',
  cooldown : 5,                              // segundos entre usos, por pessoa

  // apenasGrupo: true,  apenasAdmin: true,  apenasDono: true,  apenasVip: true

  async executar({ args, reply }) {
    const pedido = args.join(' ').trim()
    if (!pedido) {
      return reply('Usa assim:\n• *!exemploapi Lisboa* → clima\n• *!exemploapi dolar* → cotação')
    }

    try {
      // ── Rota 1: cotação (JSON simples, sem chave) ────────────────────
      if (/^(d[oó]lar|usd)$/i.test(pedido)) {
        const d = await pedirJson('https://open.er-api.com/v6/latest/USD')
        const brl = d?.rates?.BRL
        if (typeof brl !== 'number') return reply('❌ A API não devolveu a cotação. Tenta daqui a pouco.')
        return reply(`💵 *1 dólar* = *R$ ${brl.toFixed(2)}*`)
      }

      // ── Rota 2: clima de uma cidade (o texto vai no URL) ─────────────
      const d = await pedirJson(`https://wttr.in/${encodeURIComponent(pedido)}?format=j1`)
      const agora = d?.current_condition?.[0]
      if (!agora) return reply(`❌ Não encontrei o clima de *${pedido}*.`)
      return reply(
        `🌡️ *${pedido}*\n` +
        `Agora: *${agora.temp_C}°C* (sensação ${agora.FeelsLikeC}°C)\n` +
        `💧 Humidade: ${agora.humidity}%\n` +
        `☁️ ${agora.weatherDesc?.[0]?.value ?? ''}`
      )
    } catch (e) {
      // Timeout, sem internet, JSON inválido… tudo cai aqui e a pessoa fica a saber.
      const lento = e?.name === 'TimeoutError' || e?.name === 'AbortError'
      return reply(lento ? '⏳ A API demorou demasiado. Tenta de novo.' : '❌ Não consegui falar com a API agora.')
    }
  },
}

// ─────────────────────────────────────────────────────────────────────────
// OUTROS PEDIDOS QUE JÁ TENS À MÃO (apaga o que não precisares)
//
// Enviar uma IMAGEM que vem de uma API (em vez de texto):
//     async executar({ sock, msg, ctx, reply }) {
//       await sock.sendMessage(ctx.from, { image: { url: 'https://…/foto.jpg' }, caption: 'Aqui tens' }, { quoted: msg })
//     }
//
// Usar a API da KH Empire (já tem créditos e chave do dono). Dentro de
// src/plugins/ importa assim:
//     import { khApi } from '../khapi.js'
//     const r = await khApi('clima', { q: 'Lisboa' })
//     if (!r.ok) return reply(r.msg)      // já vem uma mensagem pronta (sem créditos, etc.)
//     await reply(JSON.stringify(r.resultado))
//
// POST com corpo JSON:
//     const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
//                                  body: JSON.stringify({ texto: pedido }), signal: AbortSignal.timeout(10_000) })
// ─────────────────────────────────────────────────────────────────────────
