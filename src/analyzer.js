const rules = [
  ['kadane', 'Kadane’s algorithm', /(?:currentSum|currSum|curr_max|localSum|maxSoFar|max_so_far|bestSum)|(?:max\s*\([^;]+\+[^;]+,\s*\w+\))/i, 'Array bars with local and global maximum'],
  ['two-pointers', 'Two pointers', /while\s*\(\s*(?:i|left|l)\s*<\s*(?:j|right|r)/i, 'Array with left/right pointer markers'],
  ['sliding-window', 'Sliding window', /(?:windowSum|window|left|right).*(?:while|for)|while\s*\(.*(?:left|right)/i, 'Array with a moving highlighted window'],
  ['binary-search', 'Binary search', /(?:mid|middle)\s*=.*(?:low|left).*(?:high|right)|(?:low|left)\s*<=\s*(?:high|right)/i, 'Sorted array with low, mid, and high markers'],
  ['prefix-sum', 'Prefix sum', /(?:prefix|runningSum|preSum).*\+\s*\w+\[/i, 'Array with accumulated sums beneath cells'],
  ['sorting', 'Sorting', /(?:sort\s*\(|swap\s*\(|bubble|selectionSort|insertionSort|mergeSort|quickSort)/i, 'Array bars with compare and swap highlights'],
  ['bfs', 'Breadth-first search', /(?:\bbfs\b|queue\s*<|\.push\s*\(.*(?:node|neighbor|neighbour))/i, 'Graph or tree with queue frontier'],
  ['dfs', 'Depth-first search', /(?:\bdfs\b|recursive|stack\s*<)/i, 'Graph or tree with recursion/stack frontier'],
  ['linked-list', 'Linked list', /(?:ListNode|LinkedList|next\s*;|->next)/i, 'Connected nodes and pointer updates'],
  ['stack', 'Stack', /stack\s*</i, 'Vertical push/pop stack'],
  ['vector', 'Vector / array', /vector\s*</i, 'Indexed array cells']
];

export function analyzeCode(code) {
  const diagnostics = []; const lines = code.split(/\r?\n/); const opens = [];
  lines.forEach((raw, index) => {
    const text = raw.replace(/\/\/.*$/, '');
    for (const char of text) { if ('{(['.includes(char)) opens.push({char,line:index + 1}); if ('})]'.includes(char)) { const expected = char === '}' ? '{' : char === ')' ? '(' : '['; if (!opens.length || opens.at(-1).char !== expected) diagnostics.push({level:'error',line:index + 1,message:`Unexpected “${char}”`}); else opens.pop(); } }
    const statement = text.trim();
    if (/^(?:(?:int|long|float|double|bool|string)\b|vector<[^>]+>\s+|stack<[^>]+>\s+)/.test(statement) && !statement.endsWith(';') && !statement.endsWith('{')) diagnostics.push({level:'error',line:index + 1,message:'Missing semicolon'});
  });
  opens.forEach(item => diagnostics.push({level:'error',line:item.line,message:`Unclosed “${item.char}”`}));
  if (/\bvector\s*</.test(code) && !/#include\s*<vector>/.test(code)) diagnostics.push({level:'warning',line:1,message:'Add #include <vector> for a real C++ build'});
  if (/\bcout\b/.test(code) && !/#include\s*<iostream>/.test(code)) diagnostics.push({level:'warning',line:1,message:'Add #include <iostream> for cout'});
  const matched = rules.find(([, , expression]) => expression.test(code)) || ['generic', 'Code trace', /.*/, 'Line-by-line variables and output'];
  return { key: matched[0], name: matched[1], description: matched[3], diagnostics };
}
