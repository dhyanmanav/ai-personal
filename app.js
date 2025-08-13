let pdfDoc = null, pageNum = 1, pageRendering = false, pageNumPending = null;
let pdfTextContent = "";
const scale = 1.2, canvas = document.getElementById('pdf-canvas'), ctx = canvas.getContext('2d');

// PDF.js render page
function renderPage(num) {
  pageRendering = true;
  pdfDoc.getPage(num).then(function(page) {
    const viewport = page.getViewport({ scale: scale });
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    const renderContext = { canvasContext: ctx, viewport: viewport };
    const renderTask = page.render(renderContext);

    renderTask.promise.then(function() {
      pageRendering = false;
      document.getElementById('page-num').textContent = num;
      if (pageNumPending !== null) {
        renderPage(pageNumPending);
        pageNumPending = null;
      }
    });
  });
}

// Next/Prev page handlers
function queueRenderPage(num) {
  if (pageRendering) pageNumPending = num;
  else renderPage(num);
}
document.getElementById('next-page').addEventListener('click', () => {
  if (pageNum >= pdfDoc.numPages) return;
  pageNum++;
  queueRenderPage(pageNum);
});
document.getElementById('prev-page').addEventListener('click', () => {
  if (pageNum <= 1) return;
  pageNum--;
  queueRenderPage(pageNum);
});

// Load PDF
document.getElementById('pdf-upload').addEventListener('change', function(e) {
  const file = e.target.files[0];
  if (file && file.type === 'application/pdf') {
    const fileReader = new FileReader();
    fileReader.onload = function() {
      const typedarray = new Uint8Array(this.result);
      pdfjsLib.getDocument(typedarray).promise.then(function(pdf) {
        pdfDoc = pdf;
        document.getElementById('page-count').textContent = pdf.numPages;
        renderPage(pageNum);
        pdfTextContent = "";
        let promises = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          promises.push(pdf.getPage(i).then(p => p.getTextContent()).then(textContent => {
            textContent.items.forEach(item => pdfTextContent += item.str + " ");
          }));
        }
        Promise.all(promises).then(() => console.log("PDF text extracted"));
      });
    };
    fileReader.readAsArrayBuffer(file);
  }
});

// Q&A
document.getElementById('ask-btn').addEventListener('click', () => {
  const question = document.getElementById('question-input').value;
  if (!question) return;
  const answer = findAnswerFromPDF(question);
  addMessage("You", question);
  addMessage("Assistant", answer);
});

// Answer search
function findAnswerFromPDF(query) {
  let qWords = query.toLowerCase().split(" ");
  let sentences = pdfTextContent.split(/[\.\n]/);
  let bestMatch = "";
  let maxMatches = 0;
  sentences.forEach(sentence => {
    let matchCount = 0;
    qWords.forEach(word => {
      if (sentence.toLowerCase().includes(word)) matchCount++;
    });
    if (matchCount > maxMatches) {
      bestMatch = sentence.trim();
      maxMatches = matchCount;
    }
  });
  return bestMatch || "I couldn't find relevant information in the PDF.";
}

// Chat UI
function addMessage(sender, text) {
  const chat = document.getElementById('chat-history');
  const div = document.createElement('div');
  div.innerHTML = `<b>${sender}:</b> ${text}`;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
}

// Theme toggle
document.getElementById('theme-toggle').addEventListener('click', () => {
  document.body.classList.toggle('dark-mode');
});

// Voice input
const micBtn = document.getElementById('mic-btn');
micBtn.addEventListener('click', () => {
  const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
  recognition.start();
  recognition.onresult = (event) => {
    document.getElementById('question-input').value = event.results[0][0].transcript;
  };
});

// Speak answer
document.getElementById('speak-btn').addEventListener('click', () => {
  const lastMsg = document.querySelector('#chat-history div:last-child');
  if (lastMsg) {
    const utterance = new SpeechSynthesisUtterance(lastMsg.textContent);
    speechSynthesis.speak(utterance);
  }
});
