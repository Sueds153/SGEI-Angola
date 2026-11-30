// Video Editing Pipeline - Storyboard Generator
// Takes transcription + style guide + user instructions → generates storyboard

const fs = require('fs');
const path = require('path');

const EXPORT_DIR = path.join(process.cwd(), 'video-editing', 'exportacao');

function generateStoryboard(transcriptionPath, styleGuidePath, userInstructions) {
  const trans = JSON.parse(fs.readFileSync(transcriptionPath, 'utf8'));
  const style = styleGuidePath ? JSON.parse(fs.readFileSync(styleGuidePath, 'utf8')) : {};
  const instructions = userInstructions || '';

  const segments = trans.segments || [];

  console.log('=== Gerando Storyboard ===\n');

  // Analyze style if guide provided
  let styleRules = {};
  if (style.rules) {
    styleRules = style.rules;
    console.log('Estilo carregado com', Object.keys(styleRules).length, 'regras');
  }

  // Build storyboard
  const storyboard = {
    title: `Storyboard - ${new Date().toLocaleDateString()}`,
    totalDuration: trans.duration,
    hook: {
      duration: styleRules.hookDuration || 3, // primeiros 3s são o "hook"
      text: styleRules.hookText || 'Gancho forte nos primeiros 3 segundos',
      priority: 'high'
    },
    segments: [],
    style: {
      subtitleStyle: styleRules.subtitleStyle || 'clean',
      musicStyle: styleRules.musicStyle || 'lo-fi',
      pacing: styleRules.pacing || 'normal'
    }
  };

  // Process segments with style rules
  let currentTime = 0;

  // Extract hook from first segment if available
  if (segments.length > 0) {
    const firstText = segments[0].text.substring(0, 200);
    storyboard.hook.text = instructions.includes('hook') 
      ? instructions 
      : `${firstText.substring(0, 80)}...`;
    storyboard.hook.duration = Math.min(
      styleRules.hookDuration || 3,
      segments[0].end
    );
  }

  // Transform segments into storyboard entries
  for (const seg of segments) {
    const start = seg.start;
    const end = seg.end;
    const text = seg.text.trim();
    const duration = end - start;

    // Apply style simplifications
    let simplifiedText = text;
    if (styleRules.maxWordCount) {
      // Simple truncation demo
      const words = simplifiedText.split(' ');
      if (words.length > styleRules.maxWordCount) {
        simplifiedText = words.slice(0, styleRules.maxWordCount).join(' ') + '...';
      }
    }

    storyboard.segments.push({
      id: storyboard.segments.length + 1,
      start: Math.round(start * 10) / 10,
      end: Math.round(end * 10) / 10,
      duration: Math.round(duration * 10) / 10,
      originalText: text,
      simplifiedText,
      action: styleRules.autoAction ? styleRules.autoAction(start, end, text) : ' manter segmento',
      style: {
        font: styleRules.subtitleFont || 'Inter',
        size: styleRules.subtitleSize || '16',
        color: styleRules.subtitleColor || '#FFFFFF'
      }
    });

    currentTime = end;
  }

  // Add user instruction modifications
  if (instructions) {
    const lines = instructions.split('\n').filter(l => l.trim());
    storyboard.modifications = lines.map((l, i) => ({
      id: i + 1,
      instruction: l.trim(),
      applied: false,
      timestamp: null
    }));
  }

  // Save storyboard
  const outputPath = path.join(EXPORT_DIR, 'storyboard.json');
  fs.writeFileSync(outputPath, JSON.stringify(storyboard, null, 2));

  console.log(`\n✓ Storyboard salvo em: ${outputPath}`);
  console.log(`  Total de segmentos: ${storyboard.segments.length}`);
  console.log(`  Duração total: ${storyboard.totalDuration.toFixed(1)}s`);

  // Show first 3 segments
  console.log('\nPrimeiros 3 segments do storyboard:');
  storyboard.segments.slice(0, 3).forEach(s => {
    console.log(`  [${s.start}s-${s.end}s] "${s.simplifiedText.substring(0, 60)}..."`);
  });

  return outputPath;
}

// CLI
const transcription = process.argv[2];
const styleGuide = process.argv[3];
const instructions = process.argv.slice(4).join(' ');

if (!transcription) {
  console.error('Uso: node storyboard.js <transcricao.json> [guia-estilo.json] "instrucoes"');
  process.exit(1);
}

generateStoryboard(transcription, styleGuide, instructions);