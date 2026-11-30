// Video Editing Pipeline - Transcribe Audio
// Uses Whisper to transcribe video audio to text with timestamps

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const RAW_DIR = path.join(process.cwd(), 'video-editing', 'videos-raw');
const EXPORT_DIR = path.join(process.cwd(), 'video-editing', 'exportacao');

function transcribe(videoPath) {
  const absPath = path.isAbsolute(videoPath) ? videoPath : path.join(RAW_DIR, videoPath);
  const videoName = path.basename(videoPath, path.extname(videoPath));
  const outputJson = path.join(EXPORT_DIR, `${videoName}.json`);

  console.log(`Transcrevendo: ${absPath}\n`);

  try {
    // Use openai-whisper (or faster-whisper)
    // Try faster-whisper first if available
    let cmd;
    try {
      require.resolve('faster-whisper');
      cmd = `faster-whisper "${absPath}" --output-json --model medium`;
    } catch {
      cmd = `whisper "${absPath}" --model medium --output_format json`;
    }

    const result = execSync(cmd, { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
    const data = JSON.parse(result);

    // Save JSON
    fs.writeFileSync(outputJson, JSON.stringify(data, null, 2));

    console.log(`✓ Transcrição salva em: ${outputJson}`);
    console.log(`  Palavras: ${data.text ? data.text.length : 0}`);
    console.log(`  Segmentos: ${datasegments.length}`);

    // Print first few segments
    console.log('\nPrimeiros segmentos:');
    (data.segments || []).slice(0, 5).forEach((s, i) => {
      console.log(`  [${s.start.toFixed(1)}s - ${s.end.toFixed(1)}s] "${s.text.substring(0, 60)}..."`);
    });

    return outputJson;
  } catch (err) {
    console.error(`✗ Erro na transcrição: ${err.message}`);
    if (err.stderr) console.error(err.stderr);
    return null;
  }
}

// CLI
const video = process.argv[2];
if (!video) {
  console.error('Uso: node transcribe.js <nome-do-video.mp4>');
  process.exit(1);
}

transcribe(video);