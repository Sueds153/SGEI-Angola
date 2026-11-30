// Video Editing Pipeline - Setup Script
// This orchestrates: yt-dlp + Whisper + FFmpeg + HyperFrames

const fs = require('fs');
const path = require('path');

const PROJECT_DIR = process.cwd();
const VIDEO_DIR = path.join(PROJECT_DIR, 'video-editing');
const RAW_DIR = path.join(VIDEO_DIR, 'videos-raw');
const REF_DIR = path.join(VIDEO_DIR, 'referencias');
const EXPORT_DIR = path.join(VIDEO_DIR, 'exportacao');

// Check installed tools
function checkTool(tool) {
  try {
    require('child_process').execSync(`where ${tool}`, { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

console.log('=== Video Editing Pipeline Setup ===\n');

console.log('Checking tools:');
console.log('  ffmpeg:', checkTool('ffmpeg') ? '✓' : '✗ (instale: winget install FFmpeg)');
console.log('  yt-dlp:', checkTool('yt-dlp') ? '✓' : '✗ (npm i -g yt-dlp)');
console.log('  whisper:', checkTool('whisper') ? '✓' : '✗ (pip install openai-whisper)');
console.log('  hyperframes: not a CLI tool - will use via code generation\n');

// Create directories
[RAW_DIR, REF_DIR, EXPORT_DIR].forEach(d => {
  if (!fs.existsSync(d)) {
    fs.mkdirSync(d, { recursive: true });
    console.log(`Created: ${d}`);
  }
});

console.log('\nSetup complete!');
console.log(`\nUsage:`);
console.log(`1. baixar referências: node download-ref.js <URL>`);
console.log(`2. transcrever áudio:   node transcribe.js <video.mp4>`);
console.log(`3. gerar storyboard:    node storyboard.js <transcricao.json>`);
console.log(`4. renderizar vídeo:    node render.js <script.json>`);
console.log(`5. exportar:            node export.js <projeto-hf>`);