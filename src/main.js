const { invoke } = window.__TAURI__.core;
const { open } = window.__TAURI__.dialog;

const state = {
  cards: [],
  dueCards: [],
  currentIndex: 0,
  addStep: 'front',
  tempFront: '',
  isRevealed: false,
  view: 'home'
};

const elements = {
  totalCount: document.getElementById('totalCount'),
  dueCount: document.getElementById('dueCount'),
  homeView: document.getElementById('homeView'),
  addView: document.getElementById('addView'),
  reviewView: document.getElementById('reviewView'),
  listView: document.getElementById('listView'),
  formStep: document.getElementById('formStep'),
  formLabel: document.getElementById('formLabel'),
  cardInput: document.getElementById('cardInput'),
  cardSide: document.getElementById('cardSide'),
  cardText: document.getElementById('cardText'),
  cardTextRendered: document.getElementById('cardTextRendered'),
  reviewProgress: document.getElementById('reviewProgress'),
  revealActions: document.getElementById('revealActions'),
  ratingActions: document.getElementById('ratingActions'),
  cardList: document.getElementById('cardList'),
  footerShortcut: document.getElementById('footerShortcut'),
  startReviewBtn: document.getElementById('startReviewBtn'),
  addCardBtn: document.getElementById('addCardBtn'),
  listCardBtn: document.getElementById('listCardBtn'),
  importCsvBtn: document.getElementById('importCsvBtn'),
  revealBtn: document.getElementById('revealBtn'),
  themeToggle: document.getElementById('themeToggle')
};

function renderMathContent(text) {
  const tempDiv = document.createElement('div');
  tempDiv.textContent = text;
  let content = tempDiv.innerHTML;

  content = content.replace(/\$\$([^$]+)\$\$/g, (match, math) => {
    try {
      return katex.renderToString(math.trim(), { displayMode: true, throwOnError: false });
    } catch (e) {
      return match;
    }
  });

  content = content.replace(/\$([^$\n]+)\$/g, (match, math) => {
    try {
      return katex.renderToString(math.trim(), { displayMode: false, throwOnError: false });
    } catch (e) {
      return match;
    }
  });

  return content;
}

function renderMarkdownLatex(text) {
  let content = text;

  content = renderMathContent(content);

  content = marked.parse(content, { breaks: true });

  return content;
}

function showView(viewName) {
  state.view = viewName;
  elements.homeView.classList.add('hidden');
  elements.addView.classList.add('hidden');
  elements.reviewView.classList.add('hidden');
  elements.listView.classList.add('hidden');

  switch (viewName) {
    case 'home':
      elements.homeView.classList.remove('hidden');
      elements.footerShortcut.textContent = '';
      break;
    case 'add':
      elements.addView.classList.remove('hidden');
      elements.footerShortcut.innerHTML = '<kbd>ENTER</kbd> continue';
      state.addStep = 'front';
      updateAddForm();
      elements.cardInput.focus();
      break;
    case 'review':
      elements.reviewView.classList.remove('hidden');
      elements.footerShortcut.innerHTML = '<kbd>SPACE</kbd> reveal · <kbd>1-4</kbd> rate';
      break;
    case 'list':
      elements.listView.classList.remove('hidden');
      elements.footerShortcut.innerHTML = '<kbd>DEL</kbd> delete · <kbd>ESC</kbd> back';
      renderCardList();
      break;
  }
}

function updateStats() {
  const total = state.cards.length;
  const due = state.dueCards.length;
  elements.totalCount.textContent = `${total} card${total !== 1 ? 's' : ''}`;
  elements.dueCount.textContent = `${due} due`;
}

function updateAddForm() {
  elements.formStep.textContent = state.addStep === 'front' ? 'Step 1 of 2' : 'Step 2 of 2';
  elements.formLabel.textContent = state.addStep === 'front' ? 'Front' : 'Back';
  elements.cardInput.placeholder = state.addStep === 'front' 
    ? 'Enter the question...' 
    : 'Enter the answer...';
}

async function loadCards() {
  try {
    state.cards = await invoke('get_cards');
    state.dueCards = state.cards.filter(c => {
      const due = new Date(c.due_date);
      return due <= new Date();
    });
    updateStats();
  } catch (e) {
    console.error('Failed to load cards:', e);
  }
}

async function startReview() {
  if (state.dueCards.length === 0) {
    alert('No cards due for review!');
    return;
  }
  state.currentIndex = 0;
  state.isRevealed = false;
  showView('review');
  renderReviewCard();
}

function renderReviewCard() {
  const card = state.dueCards[state.currentIndex];
  if (!card) return;

  elements.reviewProgress.textContent = `${state.currentIndex + 1} / ${state.dueCards.length}`;

  const frontHtml = renderMarkdownLatex(card.front);
  const backHtml = renderMarkdownLatex(card.back);

  elements.cardText.classList.add('hidden');
  elements.cardTextRendered.classList.remove('hidden');

  if (state.isRevealed) {
    elements.cardSide.textContent = 'Back';
    elements.cardTextRendered.innerHTML = backHtml;
    elements.revealActions.classList.add('hidden');
    elements.ratingActions.classList.remove('hidden');
    elements.footerShortcut.innerHTML = '<kbd>1</kbd> Again · <kbd>2</kbd> Hard · <kbd>3</kbd> Good · <kbd>4</kbd> Easy';
  } else {
    elements.cardSide.textContent = 'Front';
    elements.cardTextRendered.innerHTML = frontHtml;
    elements.revealActions.classList.remove('hidden');
    elements.ratingActions.classList.add('hidden');
    elements.footerShortcut.innerHTML = '<kbd>SPACE</kbd> reveal · <kbd>ESC</kbd> exit';
  }
}

function revealCard() {
  state.isRevealed = true;
  renderReviewCard();
}

async function rateCard(rating) {
  const card = state.dueCards[state.currentIndex];
  if (!card) return;

  try {
    await invoke('rate_card', { id: card.id, rating });
    await loadCards();
    
    state.currentIndex++;
    state.isRevealed = false;
    
    if (state.currentIndex >= state.dueCards.length) {
      alert('Review complete!');
      showView('home');
    } else {
      renderReviewCard();
    }
  } catch (e) {
    console.error('Failed to rate card:', e);
  }
}

function renderCardList() {
  elements.cardList.innerHTML = state.cards.map(card => `
    <div class="list-card" data-id="${card.id}">
      <div class="list-card-content">
        <div class="list-card-front">${escapeHtml(card.front)}</div>
        <div class="list-card-back">${escapeHtml(card.back)}</div>
      </div>
      <div class="list-card-content-rendered">
        <div class="list-card-front-rendered">${renderMarkdownLatex(card.front)}</div>
        <div class="list-card-back-rendered">${renderMarkdownLatex(card.back)}</div>
      </div>
      <button class="list-card-delete" data-id="${card.id}">Delete</button>
    </div>
  `).join('');

  elements.cardList.querySelectorAll('.list-card-delete').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = parseInt(btn.dataset.id);
      if (confirm('Delete this card?')) {
        try {
          await invoke('delete_card', { id });
          await loadCards();
          renderCardList();
        } catch (e) {
          console.error('Failed to delete card:', e);
        }
      }
    });
  });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

document.addEventListener('keydown', async (e) => {
  if (e.key === 'Escape' || e.key === 'ArrowLeft') {
    if (state.view === 'list') {
      showView('home');
    } else if (state.view !== 'home') {
      showView('home');
    }
    return;
  }

  if (state.view === 'home') {
    if (e.key.toLowerCase() === 'r') {
      await startReview();
    } else if (e.key.toLowerCase() === 'a') {
      state.tempFront = '';
      elements.cardInput.value = '';
      showView('add');
    } else if (e.key.toLowerCase() === 'i') {
      try {
        const path = await open({
          filters: [{ name: 'CSV', extensions: ['csv'] }]
        });
        if (path) {
          await invoke('import_csv', { path });
          await loadCards();
          alert('Cards imported!');
        }
      } catch (e) {
        console.error('Import failed:', e);
        alert('Import failed: ' + e);
      }
    } else if (e.key.toLowerCase() === 'l') {
      showView('list');
    }
    return;
  }

  if (state.view === 'add') {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (state.addStep === 'front') {
        state.tempFront = elements.cardInput.value.trim();
        if (state.tempFront) {
          state.addStep = 'back';
          elements.cardInput.value = '';
          updateAddForm();
        }
      } else {
        const back = elements.cardInput.value.trim();
        if (back && state.tempFront) {
          try {
            await invoke('add_card', { front: state.tempFront, back });
            await loadCards();
            elements.cardInput.value = '';
            state.tempFront = '';
            showView('home');
          } catch (e) {
            console.error('Failed to add card:', e);
          }
        }
      }
    }
    return;
  }

  if (state.view === 'review') {
    if (!state.isRevealed && e.key === ' ') {
      e.preventDefault();
      revealCard();
    } else if (state.isRevealed) {
      if (e.key === '1') await rateCard(1);
      else if (e.key === '2') await rateCard(2);
      else if (e.key === '3') await rateCard(3);
      else if (e.key === '4') await rateCard(4);
    }
  }
});

elements.startReviewBtn.addEventListener('click', startReview);
elements.addCardBtn.addEventListener('click', () => {
  state.tempFront = '';
  elements.cardInput.value = '';
  showView('add');
});
elements.listCardBtn.addEventListener('click', () => {
  showView('list');
});
elements.importCsvBtn.addEventListener('click', async () => {
  try {
    const path = await open({
      filters: [{ name: 'CSV', extensions: ['csv'] }]
    });
    if (path) {
      await invoke('import_csv', { path });
      await loadCards();
      alert('Cards imported!');
    }
  } catch (e) {
    console.error('Import failed:', e);
    alert('Import failed: ' + e);
  }
});
elements.revealBtn.addEventListener('click', revealCard);

document.querySelectorAll('.rating-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    rateCard(parseInt(btn.dataset.rating));
  });
});

elements.themeToggle.addEventListener('click', () => {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('theme', newTheme);
});

function initTheme() {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme) {
    document.documentElement.setAttribute('data-theme', savedTheme);
  }
}

window.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  await loadCards();
  showView('home');
});