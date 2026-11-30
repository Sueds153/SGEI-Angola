// Video Editing Pipeline - Download Reference
// Uses yt-dlp to download/reference videos for style analysis

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const REF_DIR = path.join(process.cwd(), 'video-editing', 'referencias');

function downloadRef(url) {
  console.log(`Baixando referência: ${url}\n`);

  // Use yt-dlp to get best video+audio, download info only first
  try {
    // Get video metadata
    const info = execSync(`yt-dlp -J --no-warnings "${url}"`, {
      encoding: 'utf8'
    });
    const meta = JSON.parse(info);

    const title = meta.title.replace(/[^\w\s-]/g, '_').trim();
    const safeTitle = title.replace(/\s+/g, '_').substring(0, 50);

    // Download best format (video+audio)
    const outTemplate = path.join(REF_DIR, `${safeTitle}.%(ext)s`);

    console.log(`Título: ${meta.title}`);
    console.log(`Duracao: ${Math.round(meta.duration)}s`);
    console.log(`Views: ${meta.view_count}`);

    execSync(`yt-dlp -f "best[ext=mp4]" -o "${outTemplate}" --no-warnings "${url}"`, {
      stdio: 'inherit'
    });

    console.log(`\n✓ Baixado para: ${REF_DIR}/`);
    console.log(`  Arquivo: ${safeTitle}.mp4`);
    return true;
  } catch (err) {
    console.error(`✗ Erro ao baixar: ${err.message}`);
    return false;
  }
}

// CLI
const url = process.argv[2];
if (!url) {
  console.error('Uso: node download-ref.js <URL_do_youtube>');
  process.exit(1);
}

downloadRef(url);