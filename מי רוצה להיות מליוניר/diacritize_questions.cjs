const fs = require('fs');
const vm = require('vm');

const file = 'questions.js';
const context = {};
vm.createContext(context);
vm.runInContext(fs.readFileSync(file, 'utf8') + '; this.__QUESTIONS__ = QUESTIONS;', context);
const questions = context.__QUESTIONS__;
const texts = [...new Set(questions.flatMap(item => [item.question, ...item.answers, item.correct]))];
const pointed = new Map();

const removeMarks = text => text.normalize('NFD').replace(/[\u0591-\u05C7]/g, '').normalize('NFC');
const cleanWord = word => word
  .replaceAll('|', '')
  .replace(/[\u0591-\u05AF\u05BD]/g, '');

function makePayload(batch) {
  return {
      addmorph: true,
      keepmetagim: false,
      keepqq: true,
      nodageshdefmem: false,
      patachma: false,
      task: 'nakdan',
      data: batch.join('\n'),
      useTokenization: true,
      genre: 'modern'
  };
}

function pointBatch(batch, payload) {
  if (!Array.isArray(payload.data)) throw new Error('Unexpected Nakdan response');
  const rebuilt = payload.data.map(token => {
    if (token.sep) return token.str;
    const options = token.nakdan?.options || [];
    const best = [...options].sort((a, b) => (a.levelChoice ?? 99) - (b.levelChoice ?? 99))[0];
    return best?.w ? cleanWord(best.w) : token.str;
  }).join('');
  const results = rebuilt.split(/\r?\n/u);
  if (results.length !== batch.length) throw new Error(`Batch mismatch: ${results.length}/${batch.length}`);
  return results;
}

(async () => {
  const batchSize = 10;
  const batches = [];
  for (let offset = 0; offset < texts.length; offset += batchSize) batches.push(texts.slice(offset, offset + batchSize));
  const mode = process.argv[2];
  const tempDir = '.nakdan-temp';
  if (mode === 'prepare') {
    fs.mkdirSync(tempDir, { recursive: true });
    batches.forEach((batch, index) => fs.writeFileSync(`${tempDir}/request-${index}.json`, JSON.stringify(makePayload(batch)), 'utf8'));
    fs.writeFileSync(`${tempDir}/manifest.json`, JSON.stringify(batches), 'utf8');
    console.log(`הוכנו ${batches.length} קבוצות`);
    return;
  }
  if (mode !== 'apply') throw new Error('Use prepare or apply');
  const savedBatches = JSON.parse(fs.readFileSync(`${tempDir}/manifest.json`, 'utf8'));
  for (let index = 0; index < savedBatches.length; index++) {
    const batch = savedBatches[index];
    const payload = JSON.parse(fs.readFileSync(`${tempDir}/response-${index}.json`, 'utf8'));
    const results = pointBatch(batch, payload);
    batch.forEach((text, index) => pointed.set(text, results[index].trim()));
    process.stdout.write(`עובדו ${Math.min((index + 1) * batchSize, texts.length)} מתוך ${texts.length}\n`);
  }

  for (const item of questions) {
    const originalCorrect = item.correct;
    item.question = pointed.get(item.question);
    item.answers = item.answers.map(answer => pointed.get(answer));
    item.correct = pointed.get(originalCorrect);
    if (!item.answers.includes(item.correct)) {
      const matching = item.answers.find(answer => removeMarks(answer) === originalCorrect);
      if (!matching) throw new Error(`Correct answer mismatch: ${originalCorrect}`);
      item.correct = matching;
    }
  }

  if (questions.length !== 100 || !questions.every(item => item.answers.length === 4 && item.answers.includes(item.correct))) {
    throw new Error('Validation failed; questions.js was not changed');
  }
  fs.writeFileSync(file, `const QUESTIONS = ${JSON.stringify(questions, null, 2)};\n`, 'utf8');
  console.log('questions.js נכתב ונבדק בהצלחה');
})().catch(error => { console.error(error); process.exit(1); });
