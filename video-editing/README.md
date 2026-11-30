# Video Editing Pipeline — ImportEasy Angola

Workflow automatizado para edição de vídeos usando **opencode + FFmpeg + Whisper + HyperFrames**.

## 📁 Estrutura de Pastas

```
video-editing/
├── referencias/        ← Vídeos de estudo/referência (baixados via yt-dlp)
├── videos-raw/         ← Vídeos brutos (upload seu)
├── exportacao/         ← Saídas finais (MP4, reports, configs)
├── setup.js            ← Verificação de ferramentas
├── download-ref.js     ← Baixar referência via yt-dlp
├── transcribe.js       ← Transcrever áudio via Whisper
├── storyboard.js       ← Gerar storyboard a partir da transcrição
├── render.js           ← Renderizar vídeo via HyperFrames + FFmpeg
└── export.js           ← Finalizar exportação + relatório
```

## 🛠️ Ferramentas Utilizadas

| Ferramenta | Para Que Serve | Como Usar |
|------------|----------------|-----------|
| **yt-dlp** | Baixar vídeos/legendas de YouTube, TikTok, etc. | `node video-editing/download-ref.js <URL>` |
| **Whisper** (faster-whisper) | Transcrição automática com timestamps palavra‑a‑palavra | `node video-editing/transcribe.js <video.mp4>` |
| **FFmpeg** | Cortes, concatenação, burn‑in de legendas, transcodificação | Auto‑gerado nos scripts; também `ffmpeg -i input.mp4 ...` manual |
| **HyperFrames** | Geração de motion graphics via código React/HTML → vídeo | `node video-editing/render.js <storyboard.json> <video.mp4>` |

## 🚀 Pipeline Completo (4 Passos)

### **Passo 1 — Configuração**

```bash
# Instalar ferramentas (se ainda não tiver)
# ffmpeg: winget install FFmpeg ou brew install ffmpeg
# yt-dlp: npm i -g yt-dlp
# faster-whisper: pip install faster-whisper

# Criar pastas (já feitas)
mkdir -p video-editing/{referencias,videos-raw,exportacao}
```

### **Passo 2 — Ferramentas**

```bash
# 1. Baixar 3 vídeos de criadores que você gosta
node video-editing/download-ref.js "https://youtube.com/watch?v=..."
node video-editing/download-ref.js "https://youtube.com/watch?v=..."
node video-editing/download-ref.js "https://youtube.com/watch?v=..."

# 2. Transcrever um vídeo bruto seu
node video-editing/transcribe.js "meu-video.mp4"
# Isso gera: video-editing/exportacao/meu-video.json
```

### **Passo 3 — Estilo**

```bash
# 3. Gerar storyboard analisando transcrição + estilo
node video-editing/storyboard.js \
  video-editing/exportacao/meu-video.json \
  opcional: video-editing/exportacao/guide-style.json \
  "Deixa o gancho mais rápido, legenda maior, música mais suave"
# Isso gera: video-editing/exportacao/storyboard.json
```

### **Passo 4 — Edição**

```bash
# 4. Renderizar vídeo final
node video-editing/render.js \
  video-editing/exportacao/storyboard.json \
  video-editing/videos-raw/meu-video.mp4 \
  video-editing/exportacao/video-final.mp4
# Isso gera: video-editing/exportacao/video-final.mp4
# E também: hf-config.json, ffmpeg-command.txt, projeto HyperFrames
```

```bash
# 5. Finalizar relatório
node video-editing/export.js video-editing/exportacao/video-final.mp4 \
  --name "MeuVideoFinal" --format mp4
# Isso gera: video-editing/exportacao/export-report.json
```

## 📋 Fluxo de Iteração

1. **Primeira renderização** → assiste o vídeo, anota o que quer mudar
2. **Ajustar storyboard** → edite `video-editing/exportacao/storyboard.json`:
   - Mude timestamps (`start`/`end`)
   - Mude `simplifiedText` 
   - Mude `action` ou `style`
3. **Re‑renderizar** → `node video-editing/render.js ...` → novo MP4 em segundos
4. **Repetir** até ficar conforme o estilo desejado

## ⚙️ Customização

### Guias de Estilo (style-guide.json)

Crie um arquivo com regras de estilo e passe como segundo argumento:

```json
{
  "rules": {
    "hookDuration": 2,
    "hookText": "Gancho nos primeiros 2 segundos — problema que você vai resolver",
    "maxWordCount": 20,
    "subtitleFont": "Inter",
    "subtitleSize": 18,
    "subtitleColor": "#00d4aa",
    "pacing": "rapido",
    "autoAction": "(start, end, text) => 'remover silêncios'"
  }
}
```

Exemplo:
```bash
node video-editing/storyboard.js video-editing/exportacao/meu-video.json \
  video-editing/exportacao/guide-style.json \
  "Acelera o gancho para 1 segundo, legenda em destaque amarelo"
```

### Comandos FFmpeg Personalizados

O script `render.js` gera um `ffmpeg-command.txt` na pasta `exportacao/`. Para modificar:

```bash
# Editar o arquivo e executar manualmente
cat video-editing/exportacao/ffmpeg-command.txt
# Ou adicionar flags extras via opts no export.js
```

## 🔧 Solução de Problemas

| Problema | Solução |
|----------|---------|
| `whisper: command not found` | `pip install faster-whisper` ou use `npm exec faster-whisper` |
| `ffmpeg: command not found` | Instale FFmpeg e reinicie o terminal / adicione ao PATH |
| `yt-dlp: command not found` | `npm i -g yt-dlp` |
| Vítoo muito longo (>10min) | Divida em segmentos ou ajuste `hookDuration` menor |
| Legendas fora de sincronia | Ajuste `st` (start) e `e` (end) no ffmpeg filter do `render.js` |
| Erro de memória no Whisper | Use modelo `small` ou `base` ao invés de `medium`/`large` |

## 📦 Skills Usadas Neste Projeto

Este pipeline foi construído aproveitando as skills instaladas no projeto:

- `frontend-ui-engineering` — estrutura de scripts Node/TS
- `code-simplification` — lógica limpa e mínima
- `performance-optimization` — FFmpeg presets, modelos Whisper menores
- `tdd` — tests (se houver)
- `spec-driven-development` — specs definidos antes do código

## 🛠️ Próximos Passos / Features

- [ ] Integração com BetterAuth para login de usuários no painel de edição
- [ ] Botão "one-click" no Vercel que roda todo pipeline
- [ ] Dashboard para gerenciar referências e estilos salvos
- [ ] Integração com Supabase Storage para vídeos brutos
- [ ] Real‑time preview via WebSockets durante render
- [ ] Template de motion graphics com shader effects (oklch-skill)