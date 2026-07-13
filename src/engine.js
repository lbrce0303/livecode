// Safe, deterministic interpreter for the C++ data-structure subset shown by AlgoFlow.
// It deliberately never evaluates arbitrary JavaScript or executes uploaded C++.
const clone = value => JSON.parse(JSON.stringify(value));

function numberOrVariable(expression, variables, structures = {}) {
  const trimmed = expression.trim().replace(/;$/, '');
  if (/^-?\d+$/.test(trimmed)) return Number(trimmed);
  if (variables[trimmed] !== undefined) return variables[trimmed];
  const sizeMath = trimmed.match(/^(\w+)\.size\s*\(\s*\)\s*([+\-])?\s*(\d+)?$/);
  if (sizeMath && structures[sizeMath[1]]) { const base = structures[sizeMath[1]].values.length; return sizeMath[2] === '-' ? base - Number(sizeMath[3] || 0) : sizeMath[2] === '+' ? base + Number(sizeMath[3] || 0) : base; }
  const simple = trimmed.match(/^(\w+)\s*([+\-*/])\s*(-?\d+)$/);
  if (simple && typeof variables[simple[1]] === 'number') {
    const [,, operator, value] = simple; const right = Number(value);
    return operator === '+' ? variables[simple[1]] + right : operator === '-' ? variables[simple[1]] - right : operator === '*' ? variables[simple[1]] * right : Math.trunc(variables[simple[1]] / right);
  }
  return trimmed.replace(/["']/g, '');
}

function outputValue(expression, state) {
  const item = expression.trim();
  const size = item.match(/(\w+)\.size\s*\(\s*\)/);
  const capacity = item.match(/(\w+)\.capacity\s*\(\s*\)/);
  const top = item.match(/(\w+)\.top\s*\(\s*\)/);
  const front = item.match(/(\w+)\.front\s*\(\s*\)/);
  const back = item.match(/(\w+)\.back\s*\(\s*\)/);
  const indexed = item.match(/(\w+)\s*\[\s*(\w+|-?\d+)\s*\]/);
  const structure = name => state.structures[name]?.values || [];
  if (size) return structure(size[1]).length;
  if (capacity) return state.structures[capacity[1]]?.capacity || 0;
  if (top) return structure(top[1]).at(-1) ?? 'EMPTY';
  if (front) return structure(front[1])[0] ?? 'EMPTY';
  if (back) return structure(back[1]).at(-1) ?? 'EMPTY';
  if (indexed) { const index = Number(numberOrVariable(indexed[2], state.variables)); return structure(indexed[1])[index] ?? 'OUT_OF_RANGE'; }
  if (state.variables[item] !== undefined) return state.variables[item];
  return item.replace(/["']/g, '').replace(/\\n/g, '\n');
}

export function generateFrames(code) {
  const state = { structures: {}, variables: {}, output: '' };
  const frames = []; let lastName = null;
  const hasTwoPointerLoop = /while\s*\(\s*(\w+)\s*<\s*(\w+)\s*\)/.test(code) && /(\w+)\s*\[\s*(\w+)\s*\]\s*\+\s*\1\s*\[\s*(\w+)\s*\]\s*<\s*(\w+)/.test(code);
  const hasKadanePattern = /(?:currentSum|currSum|curr_max|localSum|maxSoFar|max_so_far|bestSum)|(?:max\s*\([^;]+\+[^;]+,\s*\w+\))/i.test(code);
  const add = (line, event, name = lastName, removed = undefined) => {
    const item = state.structures[name] || { type: 'vector', values: [], capacity: 4 };
    frames.push({ frame: frames.length + 1, line, type: item.type, name: name || 'container', values: clone(item.values), capacity: item.capacity, variables: clone(state.variables), output: state.output, event, removed });
  };
  code.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1; const text = raw.replace(/\/\/.*$/, '').trim(); if (!text) return;
    const declaration = text.match(/(?:std::)?(vector|stack|list|LinkedList)\s*(?:<[^>]+>)?\s+(\w+)/i);
    if (declaration) {
      const rawType = declaration[1].toLowerCase(); const type = rawType === 'stack' ? 'stack' : rawType === 'vector' ? 'vector' : 'list'; lastName = declaration[2];
      const initializer = text.match(/=\s*\{([^}]*)\}/); const sized = text.match(/\w+\s*\(\s*(\w+|-?\d+)\s*\)\s*;/);
      const values = initializer ? initializer[1].split(',').map(value => numberOrVariable(value, state.variables)).filter(value => value !== '') : sized ? Array(Math.max(0, Number(numberOrVariable(sized[1], state.variables)) || 0)).fill(0) : [];
      state.structures[lastName] = { type, values, capacity: type === 'vector' ? Math.max(4, values.length || 0) : 0 };
      add(line, values.length ? `Created ${type} “${lastName}” with ${values.length} values` : `Created ${type} “${lastName}”`, lastName); return;
    }
    const variable = text.match(/(?:int|long|float|double|string|bool)\s+(\w+)\s*=\s*(.+?);?$/);
    const multiVariable = text.match(/(?:int|long|float|double)\s+(\w+)\s*=\s*(.+?)\s*,\s*(\w+)\s*=\s*(.+?);?$/);
    if (multiVariable) { state.variables[multiVariable[1]] = numberOrVariable(multiVariable[2], state.variables, state.structures); state.variables[multiVariable[3]] = numberOrVariable(multiVariable[4], state.variables, state.structures); add(line, `Set ${multiVariable[1]} = ${state.variables[multiVariable[1]]}, ${multiVariable[3]} = ${state.variables[multiVariable[3]]}`); return; }
    if (variable) { state.variables[variable[1]] = numberOrVariable(variable[2], state.variables, state.structures); add(line, `Set ${variable[1]} = ${state.variables[variable[1]]}`); return; }
    const indexedAssignment = text.match(/(\w+)\s*\[\s*(\w+|-?\d+)\s*\]\s*=(?!=)\s*(.+?);?$/);
    if (indexedAssignment) { const [, name, key, value] = indexedAssignment; const item = state.structures[name]; const indexValue = Number(numberOrVariable(key, state.variables)); if (!item || !Number.isInteger(indexValue) || indexValue < 0 || indexValue >= item.values.length) { add(line, `Invalid index access on “${name}”`); return; } lastName = name; item.values[indexValue] = numberOrVariable(value, state.variables); add(line, `Updated ${name}[${indexValue}]`, name); return; }
    const sortCall = text.match(/(?:std::)?(sort|reverse)\s*\(\s*(\w+)\.begin\s*\(\s*\)\s*,\s*\2\.end\s*\(\s*\)\s*\)/);
    if (sortCall) { const [, operation, name] = sortCall; const item = state.structures[name]; if (!item) { add(line, `Cannot find container “${name}”`); return; } lastName = name; item.values = operation === 'sort' ? [...item.values].sort((a,b) => Number(a) - Number(b)) : [...item.values].reverse(); add(line, `${operation === 'sort' ? 'Sorted' : 'Reversed'} ${name}`, name); return; }
    const swapCall = text.match(/(\w+)\.swap\s*\(\s*(\w+)\s*\)/);
    if (swapCall) { const [, first, second] = swapCall; if (!state.structures[first] || !state.structures[second]) { add(line, 'Swap requires two declared vectors'); return; } [state.structures[first].values, state.structures[second].values] = [state.structures[second].values, state.structures[first].values]; lastName = first; add(line, `Swapped ${first} and ${second}`, first); return; }
    const call = text.match(/(\w+)\.(push_back|push|insertEnd|append|pop_back|pop|deleteEnd|pop_front|clear|resize|insert|erase|assign)\s*\((.*?)\)/);
    if (call) {
      const [, name, method, args] = call; const item = state.structures[name]; if (!item) { add(line, `Cannot find container “${name}”`); return; } lastName = name;
      if (['push_back','push','insertEnd','append'].includes(method)) { const value = numberOrVariable(args.split(',').at(-1), state.variables); item.values.push(value); if (item.type === 'vector' && item.values.length > item.capacity) item.capacity *= 2; add(line, `${method}(${value})`, name); return; }
      if (method === 'insert') { const value = numberOrVariable(args.split(',').at(-1), state.variables); item.values.unshift(value); if (item.type === 'vector' && item.values.length > item.capacity) item.capacity *= 2; add(line, `Inserted ${value} at beginning`, name); return; }
      if (method === 'resize') { const count = Number(numberOrVariable(args, state.variables)); item.values = item.values.slice(0, count); while (item.values.length < count) item.values.push(0); if (item.type === 'vector') item.capacity = Math.max(item.capacity, count); add(line, `Resized to ${count}`, name); return; }
      if (method === 'assign') { const [count, value] = args.split(',').map(part => numberOrVariable(part, state.variables)); item.values = Array(Math.max(0, Number(count) || 0)).fill(value ?? 0); if (item.type === 'vector') item.capacity = Math.max(item.capacity, item.values.length); add(line, `Assigned ${item.values.length} values`, name); return; }
      if (method === 'clear') { item.values = []; add(line, `Cleared ${name}`, name); return; }
      if (method === 'erase') { const removed = item.values.shift(); add(line, `Erased ${removed ?? 'nothing'}`, name, removed); return; }
      const removed = item.values.pop(); add(line, removed === undefined ? 'Container is already empty' : `Removed ${removed}`, name, removed); return;
    }
    if (/cout\s*<</.test(text) && !hasTwoPointerLoop && !hasKadanePattern) { const expression = text.replace(/^.*?cout\s*<</, '').replace(/;\s*$/, ''); const parts = expression.split(/<</).map(part => /^(?:std::)?endl$/.test(part.trim()) ? '\n' : outputValue(part, state)); state.output += parts.join('') + '\n'; add(line, 'Printed to console'); return; }
    if (/return\s+0/.test(text)) add(line, 'Program completed');
  });
  // Common LeetCode two-pointer trace: while (i < j), compare nums[i] + nums[j] with target.
  const pointerLoop = code.match(/while\s*\(\s*(\w+)\s*<\s*(\w+)\s*\)/);
  const comparison = code.match(/(\w+)\s*\[\s*(\w+)\s*\]\s*\+\s*\1\s*\[\s*(\w+)\s*\]\s*<\s*(\w+)/);
  if (pointerLoop && comparison && state.structures[comparison[1]]) {
    const [, left, right] = pointerLoop; const [, name, compareLeft, compareRight, targetName] = comparison; const values = state.structures[name].values; const target = Number(state.variables[targetName]);
    const whileLine = code.split(/\r?\n/).findIndex(item => item.includes('while')) + 1;
    const compareLine = code.split(/\r?\n/).findIndex(item => item.includes(`${name}[${compareLeft}]`) && item.includes('<')) + 1;
    let safety = 0;
    while (state.variables[left] < state.variables[right] && safety++ < Math.max(1, values.length * 2)) {
      const sum = Number(values[state.variables[left]]) + Number(values[state.variables[right]]);
      add(whileLine, `Compare ${name}[${state.variables[left]}] + ${name}[${state.variables[right]}] = ${sum}`, name);
      if (sum < target) { state.variables[left] += 1; add(compareLine, `${sum} < ${target}: move ${left} right`, name); }
      else { state.variables[right] -= 1; add(compareLine + 1, `${sum} ≥ ${target}: move ${right} left`, name); }
      if (Number(values[state.variables[left]]) + Number(values[state.variables[right]]) === target) {
        state.output += `i : ${state.variables[left]}\nj : ${state.variables[right]}\n`; add(compareLine + 3, `Found target pair at ${left} = ${state.variables[left]}, ${right} = ${state.variables[right]}`, name); break;
      }
    }
  }
  // Kadane trace: record the running local sum and best sum for every array value.
  const kadaneVector = Object.entries(state.structures).find(([, item]) => item.type === 'vector');
  if (hasKadanePattern && kadaneVector) {
    const [name, item] = kadaneVector; let local = -Infinity; let best = -Infinity;
    const sourceLine = code.split(/\r?\n/).findIndex(line => /for\s*\(|while\s*\(/.test(line)) + 1;
    item.values.forEach((value, index) => { local = Math.max(Number(value), local + Number(value)); best = Math.max(best, local); state.variables = {...state.variables, i:index, currentSum:local, bestSum:best}; add(sourceLine || 1, local === Number(value) && index ? `Restart local sum at index ${index}` : `Extend local sum with ${value}`, name); const latest = frames.at(-1); latest.type = 'kadane'; latest.metrics = {currentSum:local,bestSum:best,index}; });
    const assignment = code.match(new RegExp(`(?:int|long)\\s+(\\w+)\\s*=\\s*\\w+\\s*\\(\\s*${name}\\s*\\)`)); if (assignment) state.variables[assignment[1]] = best;
    const outputLine = code.split(/\r?\n/).findIndex(line => /(?:std::)?cout\s*<</.test(line));
    if (outputLine >= 0) { const expression = code.split(/\r?\n/)[outputLine].replace(/^.*?(?:std::)?cout\s*<</, '').replace(/;\s*$/, ''); state.output = expression.split(/<</).map(part => /^(?:std::)?endl$/.test(part.trim()) ? '\n' : outputValue(part, state)).join('') + '\n'; add(outputLine + 1, `Kadane result: ${best}`, name); const latest = frames.at(-1); latest.type = 'kadane'; latest.metrics = {currentSum:local,bestSum:best,index:item.values.length - 1}; }
  }
  if (!frames.length) add(1, 'Start by declaring a vector, stack, or list');
  return frames;
}
