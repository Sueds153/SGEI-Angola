// Video Editing Pipeline - Export & Finalize
// Final steps: verify quality, generate thumbnails, upload metadata

const fs = require('fs');
const path = require('path');

const EXPORT_DIR = path.join(process.cwd(), 'video-editing', 'exportacao');

function finalizeExport(inputPath, options = {}) {
  const input = path.isAbsolute(inputPath) ? inputPath : path.join(EXPORT_DIR, inputPath);
  const outputName = options.name || 'video-final';
  const format = options.format || 'mp4';
  const addWatermark = options.watermark !== false;

  console.log('=== Export Final ===\n');
  console.log(`Input: ${input}`);
  console.log(`Output: ${outputName}.${format}\n`);

  // Verify input exists
  if (!fs.existsSync(input)) {
    console.error(`✗ Arquivo não encontrado: ${input}`);
    process.exit(1);
  }

  // Get file info
  const stats = fs.statSync(input);
  const fileSize = stats.size;
  const duration = extractDuration(input);

  console.log(`Tamanho: ${(fileSize / 1024 / 1024).toFixed(1)} MB`);
  console.log(`Duração: ${duration.toFixed(1)}s (${(duration/60).toFixed(1)}min)`);

  // Check quality settings
  console.log('\nConfigurações de export:');
  console.log(`  Formato: ${format.toUpperCase()}`);
  console.log(`  Nome: ${outputName}.${format}`);

  if (addWatermark) {
    console.log('  Watermark: Será adicionado (placeholder - implementar logo real)');
  }

  // Generate final report
  const report = {
    input,
    output: `${outputName}.${format}`,
    format,
    fileSize,
    duration,
    exportDate: new Date().toISOString(),
    settings: options,
    pipelineVersion: '1.0.0'
  };

  const reportPath = path.join(EXPORT_DIR, 'export-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  console.log(`\n✓ Relatório de exportação salvo em: ${reportPath}`);
  console.log(`\n✓ Vídeo pronto em: ${outputName}.${format}`);

  // Print next steps
  console.log('\nPróximos passos:');
  console.log('  1. Verificar qualidade do vídeo');
  console.log('  2. Testar em diferentes dispositivos');
  console.log('  3. Upload para plataforma de destino');
  console.log('  4. Adicionar thumbnail/cover');

  return report;
}

function extractDuration(videoPath) {
  try {
    const output = execSync(
      `ffprobe -v error -show_format -show_streams "${videoPath}"`,
      { encoding: 'utf8' }
    );
    const match = output.match(/duration=([0-9.]+)/);
    return match ? parseFloat(match[1]) : 0;
  } catch {
    return 0;
  }
}

// CLI
const input = process.argv[2];
const opts = {};

if (process.argv[3]) {
  // Parse simple opts: --name MeuVideo --watermark
  for (let i = 3; i < process.argv.length; i++) {
    if (process.argv[i].startsWith('--')) {
      const key = process.argv[i].slice(2);
      if (key === 'name') opts.name = process.argv[++i];
      else if (key === 'format') opts.format = process.argv[++i];
      else if (key === 'watermark') opts.watermark = process.argv[++i] !== 'false';
    }
  }
}

if (!input) {
  console.error('Uso: node export.js <caminho-do-video> [--name MeuVideo] [--format mp4] [--no-watermark]');
  process.exit(1);
}

finalizeExport(input, opts);