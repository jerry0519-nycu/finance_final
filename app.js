const DOM = {
    startScreen: document.getElementById('start-screen'),
    quizScreen: document.getElementById('quiz-screen'),
    resultScreen: document.getElementById('result-screen'),
    startBtn: document.getElementById('start-btn'),
    questionText: document.getElementById('question-text'),
    optionsGrid: document.getElementById('options-grid'),
    nextBtn: document.getElementById('next-btn'),
    feedbackMsg: document.getElementById('feedback-message'),
    progressBar: document.getElementById('progress-bar'),
    questionCounter: document.getElementById('question-counter'),
    roundIndicator: document.getElementById('round-indicator'),
    starBtn: document.getElementById('star-btn'),
    starModeToggle: document.getElementById('star-mode-toggle'),
    correctCount: document.getElementById('correct-count'),
    wrongCount: document.getElementById('wrong-count'),
    perfectScoreMsg: document.getElementById('perfect-score-msg'),
    continueMsg: document.getElementById('continue-msg'),
    wrongCountText: document.getElementById('wrong-count-text'),
    nextRoundBtn: document.getElementById('next-round-btn'),
    numQuestions: document.getElementById('num-questions'),
    masteryText: document.getElementById('mastery-text'),
    masteryBar: document.getElementById('mastery-bar'),
    resetProgressBtn: document.getElementById('reset-progress-btn'),
    nextBatchNum: document.getElementById('next-batch-num'),
    nextBatchBtn: document.getElementById('next-batch-btn'),
    returnHomeBtn: document.getElementById('return-home-btn'),
    returnHomeEarlyBtn: document.getElementById('return-home-early-btn'),
    nextBatchSetup: document.getElementById('next-batch-setup'),
    allMasteredMsg: document.getElementById('all-mastered-msg'),
    resultMasteryText: document.getElementById('result-mastery-text')
};

let allQuestions = [];
let currentRoundQuestions = [];
let nextRoundQuestions = [];
let currentSessionBatch = []; // Tracks the initial batch for the current drill session
let masteredQuestions = []; // Array of question strings that have been mastered
let starredQuestions = []; // Array of question strings that have been starred
let currentIndex = 0;
let currentRound = 1;
let stats = { correct: 0, wrong: 0 };
let isAnswered = false;

// Initialize
async function init() {
    try {
        if (window.quizQuestions) {
            allQuestions = window.quizQuestions;
            DOM.numQuestions.max = allQuestions.length;
        } else {
            throw new Error('questions.js 載入失敗');
        }
        
        loadMastery();
        loadStarred();

        // Tab Switching Logic
        const tabBtns = document.querySelectorAll('.tab-btn');
        const tabContents = document.querySelectorAll('.tab-content');
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                tabBtns.forEach(b => b.classList.remove('active'));
                tabContents.forEach(c => c.classList.remove('active', 'hidden'));
                tabContents.forEach(c => c.classList.add('hidden'));
                
                btn.classList.add('active');
                const targetId = btn.getAttribute('data-target');
                document.getElementById(targetId).classList.remove('hidden');
                document.getElementById(targetId).classList.add('active');
            });
        });

        DOM.startBtn.addEventListener('click', () => {
            const num = parseInt(DOM.numQuestions.value, 10) || 15;
            startNewBatch(num);
        });
        DOM.nextBtn.addEventListener('click', handleNext);
        DOM.nextRoundBtn.addEventListener('click', () => startQuiz(nextRoundQuestions, currentRound + 1));
        
        DOM.nextBatchBtn.addEventListener('click', () => {
            const num = parseInt(DOM.nextBatchNum.value, 10) || 5;
            startNewBatch(num);
        });

        DOM.starBtn.addEventListener('click', toggleStar);

        DOM.returnHomeBtn.addEventListener('click', () => {
            switchScreen(DOM.startScreen);
        });

        document.getElementById('pause-home-btn').addEventListener('click', () => {
            switchScreen(DOM.startScreen);
        });

        DOM.returnHomeEarlyBtn.addEventListener('click', () => {
            switchScreen(DOM.startScreen);
        });
        
        DOM.resetProgressBtn.addEventListener('click', () => {
            if (confirm('確定要清除所有已掌握題目的進度嗎？')) {
                masteredQuestions = [];
                localStorage.removeItem('quiz_mastery');
                updateMasteryUI();
            }
        });
    } catch (e) {
        DOM.questionText.textContent = '載入題庫失敗，請確認 questions.json 存在。';
        console.error(e);
    }
}

function loadMastery() {
    const saved = localStorage.getItem('quiz_mastery');
    if (saved) {
        masteredQuestions = JSON.parse(saved);
    }
    updateMasteryUI();
}

function loadStarred() {
    const saved = localStorage.getItem('quiz_starred');
    if (saved) {
        starredQuestions = JSON.parse(saved);
    }
}

function updateMasteryUI() {
    const total = allQuestions.length; // 依據真實提取的題數
    const mastered = masteredQuestions.length;
    DOM.masteryText.textContent = `${mastered} / ${total}`;
    DOM.masteryBar.style.width = `${(mastered / total) * 100}%`;
    
    // Update next batch input limits
    if (DOM.nextBatchNum) {
        DOM.nextBatchNum.max = total - mastered;
    }
}

function startNewBatch(limit) {
    let pool = allQuestions;
    if (DOM.starModeToggle.checked) {
        pool = allQuestions.filter(q => starredQuestions.includes(q.question));
        if (pool.length === 0) {
            alert('你還沒有標記任何星號題喔！');
            return;
        }
    }

    let targetPool = [];
    const poolMode = document.getElementById('pool-mode-select').value;
    
    if (poolMode === 'unmastered') {
        targetPool = pool.filter(q => !masteredQuestions.includes(q.question));
        if (targetPool.length === 0) {
            alert('🎉 太棒了！你已經掌握目標範圍內所有的題目！建議可將出題範圍改為「混合抽題」或「只練已掌握」來複習。');
            return;
        }
    } else if (poolMode === 'mastered') {
        targetPool = pool.filter(q => masteredQuestions.includes(q.question));
        if (targetPool.length === 0) {
            alert('目前還沒有已掌握的題目喔！請先選擇「優先練新題」開始練習。');
            return;
        }
    } else { // 'all'
        targetPool = [...pool];
    }
    
    // Shuffle pool
    let selected = [...targetPool].sort(() => Math.random() - 0.5);
    
    if (limit && limit > 0 && limit < selected.length) {
        selected = selected.slice(0, limit);
    }
    
    currentSessionBatch = selected;
    startQuiz(selected, 1);
}

function startQuiz(questions, round) {
    // Shuffle questions within the round
    let selected = [...questions].sort(() => Math.random() - 0.5);
    
    currentRoundQuestions = selected;
    nextRoundQuestions = [];
    currentIndex = 0;
    currentRound = round;
    stats = { correct: 0, wrong: 0 };
    
    DOM.roundIndicator.textContent = `Round ${currentRound}`;
    switchScreen(DOM.quizScreen);
    loadQuestion();
}

function loadQuestion() {
    isAnswered = false;
    DOM.nextBtn.classList.add('hidden');
    DOM.feedbackMsg.classList.add('hidden');
    
    const q = currentRoundQuestions[currentIndex];
    DOM.questionText.textContent = q.question;
    
    if (starredQuestions.includes(q.question)) {
        DOM.starBtn.classList.add('active');
    } else {
        DOM.starBtn.classList.remove('active');
    }
    
    // Update progress
    DOM.questionCounter.textContent = `${currentIndex + 1} / ${currentRoundQuestions.length}`;
    DOM.progressBar.style.width = `${((currentIndex) / currentRoundQuestions.length) * 100}%`;
    
    // Prepare options and shuffle them
    // q.options is an array [A, B, C, D]; q.answer is the correct index (0-3)
    DOM.optionsGrid.innerHTML = '';
    const optionsArray = q.options.map((text, idx) => ({ originalIndex: idx, text }));
    
    optionsArray.sort(() => Math.random() - 0.5); // Shuffle
    
    optionsArray.forEach((opt, displayIndex) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.innerHTML = `<span class="option-letter">${String.fromCharCode(65 + displayIndex)}</span><span class="option-text">${opt.text}</span>`;
        btn.dataset.originalIndex = opt.originalIndex;
        btn.addEventListener('click', () => handleAnswer(btn, opt.originalIndex, q.answer));
        DOM.optionsGrid.appendChild(btn);
    });
}

function toggleStar() {
    const q = currentRoundQuestions[currentIndex];
    if (starredQuestions.includes(q.question)) {
        starredQuestions = starredQuestions.filter(sq => sq !== q.question);
        DOM.starBtn.classList.remove('active');
    } else {
        starredQuestions.push(q.question);
        DOM.starBtn.classList.add('active');
    }
    localStorage.setItem('quiz_starred', JSON.stringify(starredQuestions));
}

function handleAnswer(btn, selectedIndex, correctIndex) {
    if (isAnswered) return;
    isAnswered = true;
    
    const isCorrect = selectedIndex === correctIndex;
    
    // Show feedback
    DOM.feedbackMsg.classList.remove('hidden');
    
    // Disable all buttons and highlight
    const allBtns = DOM.optionsGrid.querySelectorAll('.option-btn');
    allBtns.forEach(b => {
        b.disabled = true;
        if (parseInt(b.dataset.originalIndex) === correctIndex) {
            b.classList.add('correct');
        } else if (b === btn && !isCorrect) {
            b.classList.add('wrong');
        }
    });
    
    if (isCorrect) {
        DOM.feedbackMsg.textContent = '✅ 答對了！';
        DOM.feedbackMsg.className = 'feedback success';
        stats.correct++;
        // Auto advance after 1.5s if correct
        setTimeout(handleNext, 1500);
    } else {
        DOM.feedbackMsg.textContent = '❌ 答錯了！';
        DOM.feedbackMsg.className = 'feedback error';
        stats.wrong++;
        nextRoundQuestions.push(currentRoundQuestions[currentIndex]);
        DOM.nextBtn.classList.remove('hidden');
    }
}

function handleNext() {
    currentIndex++;
    if (currentIndex >= currentRoundQuestions.length) {
        showResult();
    } else {
        loadQuestion();
    }
}

function showResult() {
    DOM.progressBar.style.width = '100%';
    switchScreen(DOM.resultScreen);
    
    DOM.correctCount.textContent = stats.correct;
    DOM.wrongCount.textContent = stats.wrong;
    
    DOM.perfectScoreMsg.classList.add('hidden');
    DOM.continueMsg.classList.add('hidden');
    
    if (stats.wrong === 0) {
        // Entire batch is mastered!
        currentSessionBatch.forEach(q => {
            if (!masteredQuestions.includes(q.question)) {
                masteredQuestions.push(q.question);
            }
        });
        localStorage.setItem('quiz_mastery', JSON.stringify(masteredQuestions));
        updateMasteryUI();
        
        DOM.perfectScoreMsg.classList.remove('hidden');
        DOM.resultMasteryText.textContent = `${masteredQuestions.length} / ${allQuestions.length}`;
        
        const remaining = allQuestions.length - masteredQuestions.length;
        DOM.nextBatchNum.max = remaining;
        DOM.nextBatchNum.value = Math.min(parseInt(DOM.nextBatchNum.value) || 5, remaining);
        
        // Check if everything is mastered
        if (remaining <= 0) {
            DOM.nextBatchSetup.classList.add('hidden');
            DOM.allMasteredMsg.classList.remove('hidden');
        } else {
            DOM.nextBatchSetup.classList.remove('hidden');
            DOM.allMasteredMsg.classList.add('hidden');
        }
        
    } else {
        DOM.wrongCountText.textContent = stats.wrong;
        DOM.continueMsg.classList.remove('hidden');
    }
}

function switchScreen(screen) {
    [DOM.startScreen, DOM.quizScreen, DOM.resultScreen].forEach(s => s.classList.remove('active'));
    [DOM.startScreen, DOM.quizScreen, DOM.resultScreen].forEach(s => s.classList.add('hidden'));
    screen.classList.remove('hidden');
    screen.classList.add('active');
}

// Start
document.addEventListener('DOMContentLoaded', init);
