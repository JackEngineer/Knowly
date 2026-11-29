const marks = new WeakMap();
const clean = text => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

// Word boundaries are measured on the local take. If a spoken alias differs
// from the written caption, interpolate within that caption only.
function captionMarks(captions) {
  if (marks.has(captions)) return marks.get(captions);
  let transcript = '';
  const starts = [];
  for (const caption of captions) {
    const words = caption.words ?? [];
    const tokens = words.map(word => ({...word, text: clean(word.text)}));
    const text = clean(caption.text);
    transcript += text;
    const aligned = tokens.map(word => word.text).join('') === text;
    for (const unit of aligned ? tokens : [{...caption, text}]) {
      for (let i = 0; i < unit.text.length; i++) {
        starts.push(unit.start + (unit.end - unit.start) * i / unit.text.length);
      }
    }
  }
  const result = {transcript, starts};
  marks.set(captions, result);
  return result;
}

export function cueFrame(captions, phrase, fps, fallbackFrame) {
  const {transcript, starts} = captionMarks(captions);
  const index = transcript.indexOf(clean(phrase));
  return index < 0 ? fallbackFrame : Math.round(starts[index] * fps);
}

export function phraseStartInCaption(caption, writtenIndex, fps) {
  const index = clean(caption.text.slice(0, writtenIndex)).length;
  return Math.round(captionMarks([caption]).starts[index] * fps);
}
