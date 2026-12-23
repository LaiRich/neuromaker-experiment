// Generate question banks

const easyQuestions = [];
const hardQuestions = [];

// Easy multiplication and division
for (let a = 2; a <= 9; a++) {
    for (let b = 2; b <= 9; b++) {
        if (a <= b) {
            easyQuestions.push({
                problem: a + " \u00D7 " + b,
                answer: a * b
            });
        }

        easyQuestions.push({
            problem: (a * b) + " \u00F7 " + b,
            answer: a
        });
    }
}

// Hard two-step problems
for (let a = 12; a <= 19; a++) {
    for (let b = 2; b <= 5; b++) {
        let c = (a + b) % 9 + 2;
        let sign = (a + b) % 2 === 0 ? 1 : -1;
        let operator = sign === 1 ? " + " : " - ";

        hardQuestions.push({
            problem: a + " \u00D7 " + b + operator + c,
            answer: a * b + sign * c
        });

        hardQuestions.push({
            problem: (a * b) + " \u00F7 " + b + operator + c,
            answer: a + sign * c
        });
    }
}

// Simple two-digit multiplication
for (let a = 11; a <= 14; a++) {
    for (let b = a; b <= 14; b++) {
        hardQuestions.push({
            problem: a + " \u00D7 " + b,
            answer: a * b
        });
    }
}

// Experiment schedule (9 minutes)

const blocks = [
    { type: "baseline", duration: 90 },
    { type: "easy", duration: 90 },
    { type: "rest", duration: 30 },
    { type: "hard", duration: 90 },
    { type: "rest", duration: 30 },
    { type: "hard", duration: 90 },
    { type: "rest", duration: 30 },
    { type: "easy", duration: 90 }
];

// Experiment variables

let blockIndex = -1;
let currentQuestion = null;
let questionId = 0;
let participant;
let startTime;
let sessionTimestamp;
let questionStartTime;
let blockEndTime;
let timer;
let results = [];
let easyPool = [];
let hardPool = [];
let downloaded = false;

// Shuffle question order

function shuffle(array) {
    const copy = [...array];

    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }

    return copy;
}

// Record experiment data

function recordEvent(event, details = {}) {
    results.push({
        participant: participant,
        session: sessionTimestamp,
        event: event,
        block: blocks[blockIndex] ? blockIndex + 1 : "",
        difficulty: blocks[blockIndex]?.type ?? "",
        timestamp: Date.now(),
        elapsedTime: (performance.now() - startTime) / 1000,
        ...details
    });
}

// Display the next question

function showQuestion() {
    const difficulty = blocks[blockIndex].type;

    if (difficulty === "easy") {
        if (easyPool.length === 0) {
            easyPool = shuffle(easyQuestions);
        }

        currentQuestion = easyPool.pop();

    } else {
        if (hardPool.length === 0) {
            hardPool = shuffle(hardQuestions);
        }

        currentQuestion = hardPool.pop();
    }

    questionId++;

    document.getElementById("question").textContent =
        currentQuestion.problem;

    document.getElementById("answer").value = "";
    document.getElementById("answer").focus();

    questionStartTime = performance.now();

    recordEvent("question_shown", {
        questionId: questionId,
        question: currentQuestion.problem,
        correctAnswer: currentQuestion.answer
    });
}

// Move to the next time block

function nextBlock() {
    if (blockIndex >= 0) {

        // Record unfinished questions
        if (currentQuestion !== null) {
            recordEvent("question_unanswered", {
                questionId: questionId,
                question: currentQuestion.problem,
                correctAnswer: currentQuestion.answer
            });
        }

        currentQuestion = null;

        recordEvent("block_end");
    }

    blockIndex++;

    if (blockIndex >= blocks.length) {
        finishExperiment();
        return;
    }

    const block = blocks[blockIndex];

    blockEndTime += block.duration * 1000;

    const isMath = block.type === "easy" ||
                   block.type === "hard";

    document.getElementById("answer").hidden = !isMath;
    document.getElementById("submit").hidden = !isMath;

    recordEvent("block_start");

    if (isMath) {
        showQuestion();
    } else {
        document.getElementById("question").textContent =
            block.type === "baseline" ? "Sit still" : "Rest";
    }

    updateTimer();
}

// Update countdown timer

function updateTimer() {
    const remaining = Math.max(
        0,
        Math.ceil((blockEndTime - performance.now()) / 1000)
    );

    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;

    document.getElementById("timer").textContent =
        minutes + ":" + String(seconds).padStart(2, "0");
}

// Finish experiment

function finishExperiment() {
    clearInterval(timer);
    currentQuestion = null;

    recordEvent("session_complete");

    document.getElementById("experiment").hidden = true;
    document.getElementById("timer").hidden = true;
    document.getElementById("setup").hidden = false;
    document.getElementById("download").hidden = false;

    console.table(results);

    alert("Experiment completed. Download your data.");
}

// Start button

document.getElementById("start").onclick = function() {
    const enteredId =
        document.getElementById("participant").value.trim();

    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(enteredId)) {
        alert("Enter a valid participant number.");
        return;
    }

    // Prevent accidental loss of the previous session
    if (results.length > 0 && !downloaded) {
        if (!confirm("Previous data has not been downloaded. Continue?")) {
            return;
        }
    }

    participant = enteredId;
    blockIndex = -1;
    questionId = 0;
    results = [];
    downloaded = false;

    startTime = performance.now();
    sessionTimestamp = Date.now();
    blockEndTime = startTime;

    easyPool = shuffle(easyQuestions);
    hardPool = shuffle(hardQuestions);

    document.getElementById("setup").hidden = true;
    document.getElementById("experiment").hidden = false;
    document.getElementById("timer").hidden = false;
    document.getElementById("download").hidden = true;

    recordEvent("session_start");

    nextBlock();

    timer = setInterval(function() {
        if (performance.now() >= blockEndTime) {
            nextBlock();
        } else {
            updateTimer();
        }
    }, 50);
};

// Submit answer

document.getElementById("submit").onclick = function() {
    if (!currentQuestion ||
        performance.now() >= blockEndTime) return;

    const input = document.getElementById("answer");

    if (input.value === "") return;

    const response = Number(input.value);

    recordEvent("answer_submitted", {
        questionId: questionId,
        question: currentQuestion.problem,
        correctAnswer: currentQuestion.answer,
        response: response,
        correct: response === currentQuestion.answer,
        responseTime:
            (performance.now() - questionStartTime) / 1000
    });

    currentQuestion = null;

    showQuestion();
};

// Press Enter to submit

document.getElementById("answer").addEventListener(
    "keydown",
    function(event) {
        if (event.key === "Enter") {
            document.getElementById("submit").click();
        }
    }
);

// Download results as CSV

function downloadCSV() {
    const columns = [
        "participant",
        "session",
        "event",
        "block",
        "difficulty",
        "timestamp",
        "elapsedTime",
        "questionId",
        "question",
        "correctAnswer",
        "response",
        "correct",
        "responseTime"
    ];

    let csv = columns.join(",") + "\n";

    results.forEach(row => {
        csv += columns.map(column => {
            const value = String(row[column] ?? "");

            return '"' + value.replace(/"/g, '""') + '"';
        }).join(",") + "\n";
    });

    const blob = new Blob(["\uFEFF", csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
        participant + "_experiment_" + sessionTimestamp + ".csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(function() {
        URL.revokeObjectURL(url);
    }, 1000);

    downloaded = true;
}

// Download button

document.getElementById("download").onclick = downloadCSV;