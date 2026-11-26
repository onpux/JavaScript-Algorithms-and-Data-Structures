
'use strict';

/* =========================================================
   1. JUNGLE BACKGROUND
   ========================================================= */

const JungleBackground = (() => {
  const canvas = document.getElementById('jungle-bg');
  const treesContainer = document.getElementById('trees-bg');

  const canvasContext = canvas?.getContext('2d');
  const leafColors = ['#43a047', '#66bb6a', '#a5d6a7', '#388e3c'];

  let width = window.innerWidth;
  let height = window.innerHeight;
  let animationFrameId = null;
  let isVisible = !document.hidden;

  const prefersReducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  );

  const leaves = Array.from({ length: 24 }, () => createLeaf(true));

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function createLeaf(randomVerticalPosition = false) {
    return {
      x: Math.random() * width,
      y: randomVerticalPosition
        ? randomBetween(-height, -40)
        : randomBetween(-height * 0.2, -40),
      radius: randomBetween(12, 28),
      dx: randomBetween(-0.5, 0.7),
      dy: randomBetween(1.2, 2.7),
      angle: Math.random() * Math.PI * 2,
      angularVelocity: randomBetween(-0.01, 0.01),
      color: leafColors[
        Math.floor(Math.random() * leafColors.length)
      ]
    };
  }

  function drawTrees() {
    if (!treesContainer) return;

    const fragment = document.createDocumentFragment();
    const numberOfTrees = Math.ceil(width / 180);

    for (let i = 0; i < numberOfTrees; i++) {
      const tree = document.createElement('div');

      tree.className = 'jungle-tree';
      tree.style.left = `${i * 180 + Math.random() * 40}px`;
      tree.style.bottom = '0';
      tree.style.height = `${120 + Math.random() * 80}px`;
      tree.style.width = '48px';
      tree.style.background =
        'linear-gradient(180deg, #388e3c 60%, #1b5e20 100%)';
      tree.style.position = 'absolute';
      tree.style.borderRadius = '0 0 32px 32px';
      tree.style.opacity = String(0.7 + Math.random() * 0.2);

      fragment.appendChild(tree);
    }

    treesContainer.replaceChildren(fragment);
  }

  function resizeCanvas() {
    if (!canvas || !canvasContext) return;

    width = window.innerWidth;
    height = window.innerHeight;

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);

    canvasContext.setTransform(
      pixelRatio,
      0,
      0,
      pixelRatio,
      0,
      0
    );

    drawTrees();
    drawFrame();
  }

  function drawLeaf(leaf) {
    if (!canvasContext) return;

    canvasContext.save();
    canvasContext.translate(leaf.x, leaf.y);
    canvasContext.rotate(leaf.angle);

    canvasContext.beginPath();
    canvasContext.moveTo(0, 0);
    canvasContext.bezierCurveTo(
      leaf.radius,
      -leaf.radius,
      leaf.radius,
      leaf.radius,
      0,
      leaf.radius * 1.5
    );
    canvasContext.bezierCurveTo(
      -leaf.radius,
      leaf.radius,
      -leaf.radius,
      -leaf.radius,
      0,
      0
    );

    canvasContext.fillStyle = leaf.color;
    canvasContext.globalAlpha = 0.7;
    canvasContext.fill();

    canvasContext.restore();
  }

  function drawFrame() {
    if (!canvasContext) return;

    canvasContext.clearRect(0, 0, width, height);

    leaves.forEach(drawLeaf);
  }

  function updateLeaves() {
    leaves.forEach(leaf => {
      leaf.x += leaf.dx;
      leaf.y += leaf.dy;
      leaf.angle += leaf.angularVelocity;

      const outsideHorizontalBounds =
        leaf.x < -40 || leaf.x > width + 40;

      if (leaf.y > height + 40 || outsideHorizontalBounds) {
        Object.assign(leaf, createLeaf());
      }
    });
  }

  function animate() {
    if (!isVisible || prefersReducedMotion.matches) {
      animationFrameId = null;
      return;
    }

    updateLeaves();
    drawFrame();

    animationFrameId = requestAnimationFrame(animate);
  }

  function start() {
    if (
      animationFrameId !== null ||
      !isVisible ||
      prefersReducedMotion.matches
    ) {
      return;
    }

    animationFrameId = requestAnimationFrame(animate);
  }

  function stop() {
    if (animationFrameId === null) return;

    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }

  function handleVisibilityChange() {
    isVisible = !document.hidden;

    if (isVisible) {
      start();
    } else {
      stop();
    }
  }

  function handleMotionPreferenceChange() {
    if (prefersReducedMotion.matches) {
      stop();
      drawFrame();
    } else {
      start();
    }
  }

  window.addEventListener('resize', resizeCanvas);
  document.addEventListener(
    'visibilitychange',
    handleVisibilityChange
  );

  prefersReducedMotion.addEventListener(
    'change',
    handleMotionPreferenceChange
  );

  resizeCanvas();

  if (prefersReducedMotion.matches) {
    drawFrame();
  } else {
    start();
  }

  return {
    stop,
    start
  };
})();


/* =========================================================
   2. SEARCH ALGORITHMS - GOOGLE TRENDS
   ========================================================= */

let trendsData = [];
let trendsDataLoaded = false;
let trendsDataError = false;

const TrendsSearch = (() => {
  const resultElement = document.getElementById('searchResult');

  function normalizeTerm(term) {
    return String(term).trim().toLocaleLowerCase('en');
  }

  // Este mismo criterio se utiliza para ordenar y buscar.
  function compareTerms(a, b) {
    const first = normalizeTerm(a);
    const second = normalizeTerm(b);

    if (first < second) return -1;
    if (first > second) return 1;

    return 0;
  }

  async function loadData() {
    if (!resultElement) return;

    resultElement.textContent = 'Loading historical data...';

    try {
      const response = await fetch('trends_data.json');

      if (!response.ok) {
        throw new Error(
          `Unable to load trends_data.json (HTTP ${response.status})`
        );
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error('The trends data must be an array.');
      }

      const isValid = data.every(item =>
        item &&
        typeof item.term === 'string' &&
        typeof item.value === 'number' &&
        Number.isFinite(item.value)
      );

      if (!isValid) {
        throw new Error('The trends data contains invalid records.');
      }

      trendsData = [...data].sort((a, b) =>
        compareTerms(a.term, b.term)
      );

      trendsDataLoaded = true;
      trendsDataError = false;

      resultElement.textContent =
        `Historical data loaded: ${trendsData.length} records.`;
    } catch (error) {
      trendsDataError = true;
      trendsDataLoaded = false;

      console.error('Trends data loading error:', error);

      resultElement.textContent =
        `Unable to load historical data: ${error.message}`;
    }
  }

  function linearSearch(data, key) {
    const normalizedKey = normalizeTerm(key);

    for (const item of data) {
      if (normalizeTerm(item.term) === normalizedKey) {
        return item;
      }
    }

    return null;
  }

  function binarySearch(data, key) {
    const normalizedKey = normalizeTerm(key);

    let left = 0;
    let right = data.length - 1;

    while (left <= right) {
      const middle = Math.floor((left + right) / 2);
      const comparison = compareTerms(
        data[middle].term,
        normalizedKey
      );

      if (comparison === 0) {
        return data[middle];
      }

      if (comparison < 0) {
        left = middle + 1;
      } else {
        right = middle - 1;
      }
    }

    return null;
  }

  function search(key, algorithm) {
    if (!trendsDataLoaded) {
      if (resultElement) {
        resultElement.textContent = trendsDataError
          ? 'Historical data could not be loaded.'
          : 'Historical data is still loading.';
      }

      return;
    }

    if (!key.trim()) {
      resultElement.textContent = 'Enter a search term.';
      return;
    }

    const searchFunction =
      algorithm === 'binaria' ? binarySearch : linearSearch;

    const result = searchFunction(trendsData, key);

    resultElement.textContent = result
      ? `Found: ${result.term} (${result.value})`
      : 'Not found';
  }

  return {
    loadData,
    search,
    linearSearch,
    binarySearch
  };
})();

function buscarTrends() {
  const input = document.getElementById('searchInput');
  const type = document.getElementById('searchType');

  if (!input || !type) return;

  TrendsSearch.search(input.value, type.value);
}

function busquedaLineal(arr, key) {
  return TrendsSearch.linearSearch(arr, key);
}

function busquedaBinaria(arr, key) {
  return TrendsSearch.binarySearch(arr, key);
}


/* =========================================================
   3. STACK AND QUEUE
   ========================================================= */

// Stack: LIFO - Last In, First Out.
class Stack {
  constructor() {
    this.items = [];
  }

  push(value) {
    this.items.push(value);
  }

  pop() {
    return this.items.pop();
  }

  getAll() {
    return [...this.items];
  }

  get size() {
    return this.items.length;
  }
}

// Queue: FIFO - First In, First Out.
// A head index avoids the repeated array shifting caused by shift().
class Queue {
  constructor() {
    this.items = [];
    this.head = 0;
  }

  enqueue(value) {
    this.items.push(value);
  }

  dequeue() {
    if (this.isEmpty()) return undefined;

    const value = this.items[this.head];
    this.head++;

    // Periodically compact the internal array.
    if (
      this.head >= 64 &&
      this.head * 2 >= this.items.length
    ) {
      this.items = this.items.slice(this.head);
      this.head = 0;
    }

    return value;
  }

  getAll() {
    return this.items.slice(this.head);
  }

  isEmpty() {
    return this.head >= this.items.length;
  }

  get size() {
    return this.items.length - this.head;
  }
}

const stack = new Stack();
const queue = new Queue();

function renderCollection(elementId, values, reverse = false) {
  const container = document.getElementById(elementId);

  if (!container) return;

  const fragment = document.createDocumentFragment();
  const visibleValues = reverse ? [...values].reverse() : values;

  visibleValues.forEach(value => {
    const item = document.createElement('li');

    // textContent prevents HTML injection from user input.
    item.textContent = value;

    fragment.appendChild(item);
  });

  container.replaceChildren(fragment);
}

function renderStackQueue() {
  renderCollection('stackVisual', stack.getAll(), true);
  renderCollection('queueVisual', queue.getAll());
}

function getStackInputValue() {
  const input = document.getElementById('stackInput');

  return input ? input.value.trim() : '';
}

function pushStack() {
  const value = getStackInputValue();

  if (!value) return;

  stack.push(value);
  renderStackQueue();
}

function popStack() {
  stack.pop();
  renderStackQueue();
}

function enqueueQueue() {
  const value = getStackInputValue();

  if (!value) return;

  queue.enqueue(value);
  renderStackQueue();
}

function dequeueQueue() {
  queue.dequeue();
  renderStackQueue();
}


/* =========================================================
   4. EXPRESSION TOKENIZER
   ========================================================= */

const ExpressionTokenizer = (() => {
  const TOKEN_PATTERN =
    /\s*([0-9]+(?:\.[0-9]*)?|\.[0-9]+|[()+\-*/^])\s*/y;

  function tokenize(expression) {
    const tokens = [];
    let position = 0;

    while (position < expression.length) {
      TOKEN_PATTERN.lastIndex = position;

      const match = TOKEN_PATTERN.exec(expression);

      if (!match) {
        throw new Error(
          `Invalid character at position ${position + 1}.`
        );
      }

      tokens.push(match[1]);
      position = TOKEN_PATTERN.lastIndex;
    }

    if (tokens.length === 0) {
      throw new Error('The expression is empty.');
    }

    return tokens;
  }

  return { tokenize };
})();


/* =========================================================
   5. INFIX TO POSTFIX - SHUNTING YARD
   ========================================================= */

const ExpressionParser = (() => {
  const precedence = {
    '+': 1,
    '-': 1,
    '*': 2,
    '/': 2,
    'u-': 4,
    '^': 5
  };

  const rightAssociative = new Set(['^', 'u-']);

  function isNumber(token) {
    return /^\d+(?:\.\d*)?$|^\.\d+$/.test(token);
  }

  function isOperator(token) {
    return Object.prototype.hasOwnProperty.call(
      precedence,
      token
    );
  }

  function infixToPostfix(expression) {
    const tokens = ExpressionTokenizer.tokenize(expression);
    const output = [];
    const operators = [];

    let previousToken = null;

    for (const originalToken of tokens) {
      let token = originalToken;

      if (isNumber(token)) {
        if (
          previousToken !== null &&
          (
            isNumber(previousToken) ||
            previousToken === ')'
          )
        ) {
          throw new Error('Missing operator between operands.');
        }

        output.push(token);
      } else if (token === '(') {
        if (
          previousToken !== null &&
          (
            isNumber(previousToken) ||
            previousToken === ')'
          )
        ) {
          throw new Error('Missing operator before parenthesis.');
        }

        operators.push(token);
      } else if (token === ')') {
        if (
          previousToken === null ||
          previousToken === '(' ||
          isOperator(previousToken)
        ) {
          throw new Error('Invalid expression inside parentheses.');
        }

        let foundOpeningParenthesis = false;

        while (operators.length > 0) {
          const operator = operators.pop();

          if (operator === '(') {
            foundOpeningParenthesis = true;
            break;
          }

          output.push(operator);
        }

        if (!foundOpeningParenthesis) {
          throw new Error('Unmatched closing parenthesis.');
        }

        // Apply a pending unary minus to the parenthesized expression.
        if (operators.at(-1) === 'u-') {
          output.push(operators.pop());
        }
      } else if (isOperator(token)) {
        const isUnaryMinus =
          token === '-' &&
          (
            previousToken === null ||
            previousToken === '(' ||
            isOperator(previousToken)
          );

        if (isUnaryMinus) {
          token = 'u-';
          operators.push(token);
        } else {
          if (
            previousToken === null ||
            previousToken === '(' ||
            isOperator(previousToken)
          ) {
            throw new Error('Operator is missing an operand.');
          }

          while (operators.length > 0) {
            const top = operators.at(-1);

            if (top === '(') break;

            const currentPrecedence = precedence[token];
            const topPrecedence = precedence[top];

            const shouldPop = rightAssociative.has(token)
              ? currentPrecedence < topPrecedence
              : currentPrecedence <= topPrecedence;

            if (!shouldPop) break;

            output.push(operators.pop());
          }

          operators.push(token);
        }
      }

      previousToken = originalToken;
    }

    if (
      previousToken === '(' ||
      isOperator(previousToken)
    ) {
      throw new Error('The expression ends with an incomplete operation.');
    }

    while (operators.length > 0) {
      const operator = operators.pop();

      if (operator === '(') {
        throw new Error('Unmatched opening parenthesis.');
      }

      output.push(operator);
    }

    return output;
  }

  return {
    infixToPostfix
  };
})();

function infixToPostfix(expression) {
  return ExpressionParser.infixToPostfix(expression);
}


/* =========================================================
   6. EXPRESSION TREE
   ========================================================= */

function buildExprTree(postfix) {
  if (!Array.isArray(postfix) || postfix.length === 0) {
    throw new Error('Invalid postfix expression.');
  }

  const stack = [];

  for (const token of postfix) {
    if (/^\d+(?:\.\d*)?$|^\.\d+$/.test(token)) {
      stack.push({ val: token });
      continue;
    }

    if (token === 'u-') {
      if (stack.length < 1) {
        throw new Error('Unary operator is missing an operand.');
      }

      const operand = stack.pop();

      stack.push({
        val: token,
        right: operand
      });

      continue;
    }

    if (['+', '-', '*', '/', '^'].includes(token)) {
      if (stack.length < 2) {
        throw new Error(
          `Binary operator "${token}" is missing an operand.`
        );
      }

      const right = stack.pop();
      const left = stack.pop();

      stack.push({
        val: token,
        left,
        right
      });

      continue;
    }

    throw new Error(`Unsupported token: ${token}`);
  }

  if (stack.length !== 1) {
    throw new Error('The expression contains too many operands.');
  }

  return stack[0];
}


/* =========================================================
   7. EXPRESSION TREE EVALUATOR
   ========================================================= */

function evalExprTree(node) {
  if (!node || typeof node !== 'object') {
    throw new Error('Invalid expression tree.');
  }

  if (!node.left && !node.right) {
    const value = Number(node.val);

    if (!Number.isFinite(value)) {
      throw new Error('Invalid numeric operand.');
    }

    return value;
  }

  if (node.val === 'u-') {
    if (!node.right) {
      throw new Error('Unary minus is missing an operand.');
    }

    return -evalExprTree(node.right);
  }

  if (!node.left || !node.right) {
    throw new Error('Invalid binary expression node.');
  }

  const left = evalExprTree(node.left);
  const right = evalExprTree(node.right);

  let result;

  switch (node.val) {
    case '+':
      result = left + right;
      break;

    case '-':
      result = left - right;
      break;

    case '*':
      result = left * right;
      break;

    case '/':
      if (right === 0) {
        throw new Error('Division by zero is not allowed.');
      }

      result = left / right;
      break;

    case '^':
      result = Math.pow(left, right);
      break;

    default:
      throw new Error(`Unsupported operator: ${node.val}`);
  }

  if (!Number.isFinite(result)) {
    throw new Error('The result is outside the supported numeric range.');
  }

  return result;
}


/* =========================================================
   8. EXPRESSION TREE RENDERER
   ========================================================= */

function renderTree(node) {
  if (!node) return null;

  const container = document.createElement('div');

  if (!node.left && !node.right) {
    const leaf = document.createElement('span');

    leaf.className = 'leaf';
    leaf.textContent = node.val;

    return leaf;
  }

  container.className = 'tree-node';

  const operator = document.createElement('span');

  operator.className = 'op';
  operator.textContent = node.val === 'u-' ? '−' : node.val;

  const children = document.createElement('div');

  children.className = 'tree-children';

  if (node.left) {
    children.appendChild(renderTree(node.left));
  }

  if (node.right) {
    children.appendChild(renderTree(node.right));
  }

  container.append(operator, children);

  return container;
}


/* =========================================================
   9. CALCULATOR CONTROLLER
   ========================================================= */

function convertirEvaluar() {
  const input = document.getElementById('exprInput');
  const resultElement = document.getElementById('exprResult');
  const treeElement = document.getElementById('treeVisual');

  if (!input || !resultElement || !treeElement) return;

  const expression = input.value.trim();

  treeElement.replaceChildren();

  if (!expression) {
    resultElement.textContent = 'Enter a mathematical expression.';
    return;
  }

  try {
    const postfix = infixToPostfix(expression);
    const tree = buildExprTree(postfix);
    const result = evalExprTree(tree);

    resultElement.textContent =
      `Postfix: ${postfix.join(' ')}\nResult: ${result}`;

    const renderedTree = renderTree(tree);

    if (renderedTree) {
      treeElement.appendChild(renderedTree);
    }
  } catch (error) {
    resultElement.textContent = `Error: ${error.message}`;

    console.error('Expression evaluation error:', error);
  }
}


/* =========================================================
   10. APPLICATION INITIALIZATION
   ========================================================= */

function initializeApplication() {
  TrendsSearch.loadData();

  const trendBadges = document.querySelectorAll('.trend-sugg');

  trendBadges.forEach(badge => {
    badge.addEventListener('click', () => {
      const searchInput = document.getElementById('searchInput');

      if (!searchInput) return;

      searchInput.value = badge.textContent.trim();
      buscarTrends();
    });
  });

  renderStackQueue();
}

initializeApplication();
