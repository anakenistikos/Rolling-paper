// script.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.4/firebase-app.js";
import {
  getDatabase,
  ref,
  push,
  set,
  onValue,
  update,
  remove
} from "https://www.gstatic.com/firebasejs/10.12.4/firebase-database.js";

/* ====== 1) Firebase 설정값 ====== */
const firebaseConfig = {
  apiKey: "AIzaSyCDfxKa7JqgucxNUSa6EPEr5VPs6-r-TuQ",
  authDomain: "comeonguys-fe7ce.firebaseapp.com",
  databaseURL: "https://comeonguys-fe7ce-default-rtdb.firebaseio.com",
  projectId: "comeonguys-fe7ce",
  storageBucket: "comeonguys-fe7ce.appspot.com",
  messagingSenderId: "740948195895",
  appId: "1:740948195895:web:a878a9ae485b846aa35db2"
};
/* ========================================================= */

/* h1 클릭 → 새로고침 */
const h1 = document.querySelector("h1");
if (h1) h1.addEventListener("click", () => location.reload());


const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

const postsEl = document.getElementById("posts");
const submitBtn = document.getElementById("submit");
// ====== 📦 posts 캐시 (정렬 즉시 반영용) ======
let cachedPosts = [];

submitBtn.addEventListener("click", async () => {
  const name = document.getElementById("name").value.trim();
  const message = document.getElementById("message").value.trim();
  if (!message) return alert("Please write a Message.");
  const newPostRef = push(ref(db, "posts"));
  await set(newPostRef, {
    name: name || "unknown",
    message,
    timestamp: Date.now()
  });
  document.getElementById("message").value = "";
});

let currentSort = "newest"; // newest | oldest | popular

function applySort(arr) {
  if (currentSort === "newest") {
    arr.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  } else if (currentSort === "oldest") {
    arr.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
  } else if (currentSort === "popular") {
    arr.sort((a, b) => (b.likes || 0) - (a.likes || 0));
  }
  return arr;
}


/* 실시간으로 전체 posts 감시 -> UI 렌더링 */
onValue(ref(db, "posts"), (snapshot) => {
  const data = snapshot.val() || {};
  cachedPosts = Object.keys(data).map(key => ({ id: key, ...data[key] }));

  applySort(cachedPosts);
  renderPosts(cachedPosts);
});



/* 렌더링 함수 (단일 정의) */
function renderPosts(postsArray) {
  postsEl.innerHTML = "";
  if (postsArray.length === 0) {
    postsEl.innerHTML = `<div class="post"><div class="text">Make your first post!</div></div>`;
    return;
  }

  postsArray.forEach(post => {
    const postDiv = document.createElement("div");
    postDiv.className = "post";
    const time = post.timestamp ? new Date(post.timestamp).toLocaleString() : "";
    postDiv.innerHTML = `
      <div class="meta">
        <div><strong>${escapeHtml(post.name || "Unknown")}</strong></div>
        <div class="muted">${escapeHtml(time)}</div>
        <div class="actions">
          <button data-edit="${post.id}" class="icon-btn" title="Edit">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 20h9"/>
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
            </svg>
          </button>
          <button data-delete="${post.id}" class="icon-btn" title="Delete">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              <path d="M10 11v6"/>
              <path d="M14 11v6"/>
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
            </svg>
          </button>
        </div>
      </div>
      <div class="text">${escapeHtml(post.message)}</div>
      <div class="reply-list" id="replies-${post.id}"></div>

      <div class="reply-form" id="reply-form-${post.id}">
        <input type="text" id="reply-name-${post.id}" placeholder="Name(Optional)" maxlength="50"/>
        <textarea id="reply-text-${post.id}" placeholder="Reply (under 500 characters)" maxlength="500"></textarea>
        <button data-postid="${post.id}" class="reply-submit reply-btn">Reply</button>
      </div>
    `;
    postsEl.appendChild(postDiv);

    // 편집/삭제 이벤트
    const editBtn = postDiv.querySelector("[data-edit]");
    editBtn.addEventListener("click", () => editPost(post.id, post.message));
    const delBtn = postDiv.querySelector("[data-delete]");
    delBtn.addEventListener("click", () => deletePost(post.id));

    // 답글 이벤트
    const replyBtn = postDiv.querySelector(".reply-submit");
    replyBtn.addEventListener("click", async (e) => {
      const pid = e.currentTarget.dataset.postid;
      const rname = document.getElementById(`reply-name-${pid}`).value.trim() || "unknown";
      const rtext = document.getElementById(`reply-text-${pid}`).value.trim();
      if (!rtext) return alert("Reply.");
      const replyRef = push(ref(db, `posts/${pid}/replies`));
      await set(replyRef, {
        name: rname,
        message: rtext,
        timestamp: Date.now()
      });
      document.getElementById(`reply-text-${pid}`).value = "";
    });

    // 답글 렌더링
    const repliesContainer = postDiv.querySelector(`#replies-${post.id}`);
    onValue(ref(db, `posts/${post.id}/replies`), (snap) => {
      const rdata = snap.val() || {};
      const rarr = Object.keys(rdata).map(key => ({ id: key, ...rdata[key] }));
      rarr.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      repliesContainer.innerHTML = "";

      rarr.forEach(r => {
        const rdiv = document.createElement("div");
        rdiv.className = "reply";
        const rtime = r.timestamp ? new Date(r.timestamp).toLocaleString() : "";

        rdiv.innerHTML = `
          <div class="reply-header">
            <div>
              <strong>${escapeHtml(r.name)}</strong>
              <span class="reply-time">${escapeHtml(rtime)}</span>
            </div>
            <div class="actions">
              <button class="icon-btn reply-edit-btn" data-edit data-postid="${post.id}" data-replyid="${r.id}" title="Edit">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9"/>
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
                </svg>
              </button>
              <button class="icon-btn reply-delete-btn" data-delete data-postid="${post.id}" data-replyid="${r.id}" title="Delete">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                  <path d="M10 11v6"/>
                  <path d="M14 11v6"/>
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                </svg>
              </button>
            </div>
          </div>
          <div class="reply-body">${escapeHtml(r.message)}</div>
        `;

        repliesContainer.appendChild(rdiv);

        const replyEditBtn = rdiv.querySelector(".reply-edit-btn");
        replyEditBtn.addEventListener("click", () => {
          editReply(post.id, r.id, r.message);
        });

        const replyDeleteBtn = rdiv.querySelector(".reply-delete-btn");
        replyDeleteBtn.addEventListener("click", () => {
          deleteReply(post.id, r.id);
        });
      });
    });
  });
}

/* ====== 수정 기능 ====== */
function editPost(postId, oldMessage) {
  const promptText = window.currentWarnings?.edit || "Please enter modifications:";
  const newMessage = prompt(promptText, oldMessage);
  if (newMessage !== null && newMessage.trim() !== "") {
    update(ref(db, "posts/" + postId), {
      message: newMessage,
    }).catch(e => {
      alert(e.message || "Error updating post.");
    });
  }
}

/* ====== 삭제 기능 ====== */
function deletePost(postId) {
  const confirmText = window.currentWarnings?.delete || "Are you sure to delete it?";
  if (confirm(confirmText)) {
    remove(ref(db, "posts/" + postId)).catch(e => {
      alert(e.message || "Error deleting post.");
    });
  }
}

/* ====== 답글 수정 기능 ====== */
function editReply(postId, replyId, oldMessage) {
  const promptText =
    window.currentWarnings?.editReply ||
    window.currentWarnings?.edit ||
    "Please enter modifications:";

  const newMessage = prompt(promptText, oldMessage);
  if (newMessage !== null && newMessage.trim() !== "") {
    update(ref(db, `posts/${postId}/replies/${replyId}`), {
      message: newMessage,
    }).catch(e => {
      alert(e.message || "Error updating reply.");
    });
  }
}

/* ====== 답글 삭제 기능 ====== */
function deleteReply(postId, replyId) {
  const confirmText =
    window.currentWarnings?.deleteReply ||
    window.currentWarnings?.delete ||
    "Are you sure to delete this reply?";

  if (confirm(confirmText)) {
    remove(ref(db, `posts/${postId}/replies/${replyId}`)).catch(e => {
      alert(e.message || "Error deleting reply.");
    });
  }
}

/* 간단한 XSS 방지용 이스케이프 */
function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/* ===================== ⚙️ 설정 패널 관련 ===================== */
const settingsBtn = document.getElementById("settingsBtn");
const settingsPanel = document.getElementById("settingsPanel");
const closeSettings = document.getElementById("closeSettings");
const languageSelect = document.getElementById("languageSelect");

// 현재 언어 저장 (기본: 영어)
let currentLang = localStorage.getItem("lang") || "en";

// 🌗 테마 관련 요소
const themeToggle = document.getElementById("themeToggle");
const themeLabel = document.getElementById("themeLabel");
let currentTheme = localStorage.getItem("theme") || "light";

// 패널 열기
settingsBtn.addEventListener("click", () => {
  settingsPanel.classList.add("open");
  settingsBtn.style.display = "none";
});

// 패널 닫기
closeSettings.addEventListener("click", () => {
  settingsPanel.classList.remove("open");
  setTimeout(() => {
    settingsBtn.style.display = "block";
  }, 300);
});

// 언어 변경 시 반영
languageSelect.value = currentLang;
languageSelect.addEventListener("change", (e) => {
  currentLang = e.target.value;
  localStorage.setItem("lang", currentLang);
  applyLanguage(currentLang);
  updateLanguageTexts(currentLang);
});

/* 언어별 번역 텍스트 정의 */
const translations = {
  ko: {
    settingsTitle: "설정",
    languageTitle: "언어 설정",
    themeTitle: "테마",
    themeLight: "라이트 모드",
    themeDark: "다크 모드",
    mainTitle: "롤링 페이퍼 ✨",
    subtitle: "누구나 메세지를 남기고 볼 수 있습니다.",
    namePlaceholder: "이름 (선택사항)",
    messagePlaceholder: "메시지를 입력하세요",
    replyPlaceholder: "답글을 입력하세요",
    submit: "게시",
    footer: "글 작성 중 비속어는 자제해주세요",
    replyBtn: "답장",
    replyNamePlaceholder: "이름 (선택사항)",
    editWarning: "수정할 내용을 작성해주세요",
    deleteWarning: "정말 삭제하시겠습니까?",
    sortLabel: "정렬 기준",
    sortNewest: "최신순",
    sortOldest: "오래된 순",
    sortPopular: "인기순"
  },
  en: {
    settingsTitle: "Settings",
    languageTitle: "Language",
    themeTitle: "Theme",
    themeLight: "Light mode",
    themeDark: "Dark mode",
    mainTitle: "Rolling Paper ✨",
    subtitle: "Anyone can write and read the letters.",
    namePlaceholder: "Name (optional)",
    messagePlaceholder: "Write your message",
    replyPlaceholder: "Reply (under 500 characters)",
    submit: "Post",
    footer: "Please refrain from using non-verbal words",
    replyBtn: "Reply",
    replyNamePlaceholder: "Name (optional)",
    editWarning: "Please enter modifications:",
    deleteWarning: "Are you sure to delete it?",
    sortLabel: "Sort by",
    sortNewest: "Latest",
    sortOldest: "Oldest",
    sortPopular: "Popular"
  },
  ja: {
    settingsTitle: "設定",
    languageTitle: "言語設定",
    themeTitle: "テーマ",
    themeLight: "ライトモード",
    themeDark: "ダークモード",
    mainTitle: "ローリングペーパー ✨",
    subtitle: "誰でもメッセージを書いたり読んだりできます。",
    namePlaceholder: "名前（任意）",
    messagePlaceholder: "メッセージを入力してください",
    replyPlaceholder: "返信を入力してください",
    submit: "掲示",
    footer: "非言語的な表現（暴言など）は控えてください",
    replyBtn: "返信",
    replyNamePlaceholder: "名前（任意）",
    editWarning: "修正する内容を入力してください",
    deleteWarning: "このメッセージを削除しますか？",
    sortLabel: "並び替え",
    sortNewest: "新しい順",
    sortOldest: "古い順",
    sortPopular: "人気順"
  },
  zh: {
  settingsTitle: "设置",
  languageTitle: "语言",
  themeTitle: "主题",
  themeLight: "亮色模式",
  themeDark: "深色模式",
  mainTitle: "留言纸 ✨",
  subtitle: "任何人都可以留言与阅读。",
  namePlaceholder: "名字（可选）",
  messagePlaceholder: "写下你的留言",
  replyPlaceholder: "回复（最多500字）",
  submit: "发布",
  footer: "请避免使用不文明语言",
  replyBtn: "回复",
  replyNamePlaceholder: "名字（可选）",
  editWarning: "请输入修改内容：",
  deleteWarning: "确定要删除吗？",
  sortLabel: "排序方式",
  sortNewest: "最新",
  sortOldest: "最早",
  sortPopular: "最受欢迎"
},
es: {
  settingsTitle: "Configuración",
  languageTitle: "Idioma",
  themeTitle: "Tema",
  themeLight: "Modo claro",
  themeDark: "Modo oscuro",
  mainTitle: "Papel Rodante ✨",
  subtitle: "Cualquiera puede escribir y leer mensajes.",
  namePlaceholder: "Nombre (opcional)",
  messagePlaceholder: "Escribe tu mensaje",
  replyPlaceholder: "Responder (máx. 500 caracteres)",
  submit: "Publicar",
  footer: "Por favor, evita usar lenguaje inapropiado",
  replyBtn: "Responder",
  replyNamePlaceholder: "Nombre (opcional)",
  editWarning: "Ingrese las modificaciones:",
  deleteWarning: "¿Estás seguro de que deseas eliminarlo?",
  sortLabel: "Ordenar por",
  sortNewest: "Más recientes",
  sortOldest: "Más antiguos",
  sortPopular: "Populares"
},
ar: {
  settingsTitle: "الإعدادات",
  languageTitle: "اللغة",
  themeTitle: "الوضع",
  themeLight: "وضع النهار",
  themeDark: "وضع الليل",
  mainTitle: "ورقة الرسائل ✨",
  subtitle: "يمكن للجميع كتابة وقراءة الرسائل.",
  namePlaceholder: "الاسم (اختياري)",
  messagePlaceholder: "اكتب رسالتك",
  replyPlaceholder: "اكتب ردًا (حتى 500 حرف)",
  submit: "نشر",
  footer: "يرجى تجنب استخدام الألفاظ المسيئة",
  replyBtn: "رد",
  replyNamePlaceholder: "الاسم (اختياري)",
  editWarning: "أدخل التعديلات:",
  deleteWarning: "هل أنت متأكد أنك تريد الحذف؟",
  sortLabel: "الترتيب حسب",
  sortNewest: "الأحدث",
  sortOldest: "الأقدم",
  sortPopular: "الأكثر شيوعًا"
},
  vi: {
  settingsTitle: "Cài đặt",
  languageTitle: "Ngôn ngữ",
  themeTitle: "Chủ đề",
  themeLight: "Chế độ sáng",
  themeDark: "Chế độ tối",
  mainTitle: "Tấm Thiệp Lưu Bút ✨",
  subtitle: "Ai cũng có thể viết và đọc lời nhắn.",
  namePlaceholder: "Tên (tùy chọn)",
  messagePlaceholder: "Viết tin nhắn",
  replyPlaceholder: "Trả lời (tối đa 500 ký tự)",
  submit: "Đăng",
  footer: "Vui lòng tránh sử dụng lời lẽ thô tục",
  replyBtn: "Trả lời",
  replyNamePlaceholder: "Tên (tùy chọn)",
  editWarning: "Hãy nhập nội dung chỉnh sửa:",
  deleteWarning: "Bạn có chắc muốn xóa không?",
  sortLabel: "Sắp xếp theo",
  sortNewest: "Mới nhất",
  sortOldest: "Cũ nhất",
  sortPopular: "Phổ biến"
},
el: {
  settingsTitle: "Ρυθμίσεις",
  languageTitle: "Γλώσσα",
  themeTitle: "Θέμα",
  themeLight: "Φωτεινή λειτουργία",
  themeDark: "Σκοτεινή λειτουργία",
  mainTitle: "Χαρτί Ευχών ✨",
  subtitle: "Ο καθένας μπορεί να γράψει και να διαβάσει μηνύματα.",
  namePlaceholder: "Όνομα (προαιρετικό)",
  messagePlaceholder: "Γράψτε το μήνυμά σας",
  replyPlaceholder: "Απάντηση (έως 500 χαρακτήρες)",
  submit: "Δημοσίευση",
  footer: "Αποφύγετε προσβλητικές εκφράσεις",
  replyBtn: "Απάντηση",
  replyNamePlaceholder: "Όνομα (προαιρετικό)",
  editWarning: "Εισαγάγετε τις αλλαγές:",
  deleteWarning: "Είστε σίγουρος ότι θέλετε να το διαγράψετε;",
  sortLabel: "Ταξινόμηση",
  sortNewest: "Νεότερα",
  sortOldest: "Παλαιότερα",
  sortPopular: "Δημοφιλή"
},
fr: {
  settingsTitle: "Paramètres",
  languageTitle: "Langue",
  themeTitle: "Thème",
  themeLight: "Mode clair",
  themeDark: "Mode sombre",
  mainTitle: "Papier Roulant ✨",
  subtitle: "Tout le monde peut écrire et lire les messages.",
  namePlaceholder: "Nom (optionnel)",
  messagePlaceholder: "Écrivez votre message",
  replyPlaceholder: "Écrire une réponse",
  submit: "Publier",
  footer: "Veuillez éviter les propos offensants",
  replyBtn: "Répondre",
  replyNamePlaceholder: "Nom (optionnel)",
  editWarning: "Éditez le message :",
  deleteWarning: "Supprimer ce message ?",
  sortLabel: "Trier par",
  sortNewest: "Les plus récents",
  sortOldest: "Les plus anciens",
  sortPopular: "Populaires"
},
de: {
  settingsTitle: "Einstellungen",
  languageTitle: "Sprache",
  themeTitle: "Thema",
  themeLight: "Heller Modus",
  themeDark: "Dunkler Modus",
  mainTitle: "Botschaftstafel ✨",
  subtitle: "Jeder kann Nachrichten schreiben und lesen.",
  namePlaceholder: "Name (optional)",
  messagePlaceholder: "Nachricht eingeben",
  replyPlaceholder: "Antwort eingeben (max. 500 Zeichen)",
  submit: "Posten",
  footer: "Bitte vermeiden Sie unangemessene Ausdrücke",
  replyBtn: "Antworten",
  replyNamePlaceholder: "Name (optional)",
  editWarning: "Bitte Änderungen eingeben:",
  deleteWarning: "Sind Sie sicher, dass Sie es löschen möchten?",
  sortLabel: "Sortieren nach",
  sortNewest: "Neueste",
  sortOldest: "Älteste",
  sortPopular: "Beliebt"
},
uk: {
  settingsTitle: "Налаштування",
  languageTitle: "Мова",
  themeTitle: "Тема",
  themeLight: "Світлий режим",
  themeDark: "Темний режим",
  mainTitle: "Ролінг Папер ✨",
  subtitle: "Будь-хто може писати й читати повідомлення.",
  namePlaceholder: "Ім’я (необов’язково)",
  messagePlaceholder: "Напишіть повідомлення",
  replyPlaceholder: "Відповідь (до 500 символів)",
  submit: "Опублікувати",
  footer: "Будь ласка, утримуйтесь від образливих слів",
  replyBtn: "Відповісти",
  replyNamePlaceholder: "Ім’я (необов’язково)",
  editWarning: "Введіть зміни:",
  deleteWarning: "Ви впевнені, що хочете видалити?",
  sortLabel: "Сортувати за",
  sortNewest: "Найновіші",
  sortOldest: "Найстаріші",
  sortPopular: "Популярні"
}
};

/*  테마 적용 함수 */
function applyTheme(theme) {
  currentTheme = theme;
  const root = document.documentElement;
  if (theme === "dark") {
    root.classList.add("dark-theme");
    if (themeToggle) themeToggle.checked = true;
  } else {
    root.classList.remove("dark-theme");
    if (themeToggle) themeToggle.checked = false;
  }
  localStorage.setItem("theme", theme);

  const t = translations[currentLang] || translations.en;
  if (themeLabel) {
    themeLabel.textContent = theme === "dark"
      ? (t.themeDark || "Dark mode")
      : (t.themeLight || "Light mode");
  }
}

// 토글 스위치 이벤트
if (themeToggle) {
  themeToggle.addEventListener("change", (e) => {
    applyTheme(e.target.checked ? "dark" : "light");
  });
}

/* 번역된 텍스트들을 동적 요소에 반영 */
function updateLanguageTexts(lang) {
  const t = translations[lang] || translations.en;

  // footer 텍스트 변경
  const footerSmall = document.querySelector("footer small");
  if (footerSmall) footerSmall.textContent = t.footer;

  // 메인 이름 placeholder
  const nameInput = document.getElementById("name");
  if (nameInput) nameInput.placeholder = t.namePlaceholder;

  // ====== 🔽 정렬 UI 번역 ======
const sortLabel = document.querySelector('label[for="sortSelect"]');
if (sortLabel) sortLabel.textContent = t.sortLabel;

const sortSelect = document.getElementById("sortSelect");
if (sortSelect) {
  const newest = sortSelect.querySelector('option[value="newest"]');
  const oldest = sortSelect.querySelector('option[value="oldest"]');
  const popular = sortSelect.querySelector('option[value="popular"]');

  if (newest) newest.textContent = t.sortNewest;
  if (oldest) oldest.textContent = t.sortOldest;
  if (popular) popular.textContent = t.sortPopular;
}

  // reply-name-* placeholder (동적 요소)
  document.querySelectorAll('[id^="reply-name-"]').forEach(el => {
    el.placeholder = t.replyNamePlaceholder || t.namePlaceholder;
  });

  // reply buttons (동적)
  document.querySelectorAll(".reply-btn").forEach(btn => {
    btn.textContent = t.replyBtn;
  });

  // edit/delete 버튼 title (툴팁)
  document.querySelectorAll('[data-edit]').forEach(btn => {
    btn.title = t.editBtnTitle || "Edit";
  });
  document.querySelectorAll('[data-delete]').forEach(btn => {
    btn.title = t.deleteBtnTitle || "Delete";
  });

  // 답글 textarea placeholder (동적)
  document.querySelectorAll('[id^="reply-text-"]').forEach(el => {
    el.placeholder = t.replyPlaceholder;
  });

  // 전역 경고문구 저장
  window.currentWarnings = {
    edit: t.editWarning,
    delete: t.deleteWarning
  };

  // 테마 라벨도 언어 바뀔 때 다시 반영
  if (themeLabel) {
    themeLabel.textContent =
      currentTheme === "dark" ? (t.themeDark || "Dark mode") : (t.themeLight || "Light mode");
  }
}

/* 언어 적용 함수 */
function applyLanguage(lang) {
  const t = translations[lang] || translations.en;

  document.getElementById("settingsTitle").innerText = t.settingsTitle;
  document.getElementById("languageTitle").innerText = t.languageTitle;

  const themeTitleEl = document.getElementById("themeTitle");
  if (themeTitleEl) themeTitleEl.innerText = t.themeTitle || "Theme";

  const mainTitle = document.querySelector("h1");
  const subtitle = document.querySelector("header p");
  if (mainTitle) mainTitle.innerText = t.mainTitle;
  if (subtitle) subtitle.innerText = t.subtitle;

  const nameInput = document.getElementById("name");
  if (nameInput) nameInput.placeholder = t.namePlaceholder;

  const msgInput = document.getElementById("message");
  if (msgInput) msgInput.placeholder = t.messagePlaceholder;

  const submitBtnEl = document.getElementById("submit");
  if (submitBtnEl) submitBtnEl.textContent = t.submit;

  document.documentElement.dir = (lang === "ar" ? "rtl" : "ltr"); /* 아랍어 전용 */

  // 답글 placeholder 변경
  document.querySelectorAll("textarea").forEach((el) => {
    if (el.id.startsWith("reply-text")) el.placeholder = t.replyPlaceholder;
  });

  updateLanguageTexts(lang);
}

// 페이지 로드 시 언어/테마 초기 적용
applyTheme(currentTheme);
applyLanguage(currentLang);

const sortSelect = document.getElementById("sortSelect");

if (sortSelect) {
  sortSelect.addEventListener("change", (e) => {
    currentSort = e.target.value;

    // ====== 🔁 정렬 즉시 UI 반영 ======
    const copy = [...cachedPosts];
    applySort(copy);
    renderPosts(copy);
  });
}


// ===== Command Console (Enter to run) =====
(function () {
  const input = document.getElementById("cmdInput");
  const title = document.getElementById("rpTitle") || document.querySelector("h1");
  const body = document.body;

  if (!input || !title || !body) return;

  // Persistent UI elements
  let echoEl = null;

  function ensureEchoEl() {
    if (echoEl) return echoEl;
    echoEl = document.createElement("div");
    echoEl.className = "rp-echo";
    echoEl.setAttribute("aria-hidden", "true");
    document.body.appendChild(echoEl);
    return echoEl;
  }

  function setClass(className, on) {
    body.classList.toggle(className, Boolean(on));
  }

  function toggleClass(className) {
    body.classList.toggle(className);
    return body.classList.contains(className);
  }

  function getLatestPostMessage() {
    if (!Array.isArray(cachedPosts) || cachedPosts.length === 0) return "";
    let latest = cachedPosts[0];
    for (const p of cachedPosts) {
      if ((p?.timestamp || 0) > (latest?.timestamp || 0)) latest = p;
    }
    return (latest?.message || "").trim();
  }

  function updateEcho() {
    const enabled = body.classList.contains("rp-echo-on");
    if (!enabled) {
      if (echoEl) echoEl.remove();
      echoEl = null;
      return;
    }

    const msg = getLatestPostMessage();
    const el = ensureEchoEl();
    el.textContent = msg ? msg : "";
  }

  // Update echo automatically when posts change
  const _originalRenderPosts = renderPosts;
  if (!_originalRenderPosts.__echoWrapped) {
    const wrapped = function (...args) {
      _originalRenderPosts.apply(this, args);
      updateEcho();
    };
    wrapped.__echoWrapped = true;
    // Replace reference used elsewhere
    renderPosts = wrapped;
  }

  // ----- Effects -----
  function typewriterTitle() {
    const full = (title.textContent || "").trim();
    if (!full) return;

    // If already typewriter mode, restore instantly
    if (title.dataset.twActive === "1") {
      title.textContent = title.dataset.twFull || full;
      delete title.dataset.twActive;
      delete title.dataset.twFull;
      title.classList.remove("rp-typewriter-caret");
      title.classList.remove("rp-typewriter-caret");
      return;
    }

    title.dataset.twActive = "1";
    title.dataset.twFull = full;
    title.textContent = "";

    title.classList.add("rp-typewriter-caret");
    title.classList.add("rp-typewriter-caret");

    let i = 0;
    const step = () => {
      // If user toggled off mid-way
      if (title.dataset.twActive !== "1") return;
      title.textContent = full.slice(0, i);
      i += 1;
      if (i <= full.length) {
        setTimeout(step, 55);
      }
    };
    step();
  }

  function partyBurst() {
    // Title wiggle (short)
    title.classList.add("rp-party-wiggle");
    setTimeout(() => title.classList.remove("rp-party-wiggle"), 1100);

    // Confetti burst
    const confettiWrap = document.createElement("div");
    confettiWrap.className = "rp-confetti-container";
    confettiWrap.setAttribute("aria-hidden", "true");
    document.body.appendChild(confettiWrap);

    const count = 70;
    for (let i = 0; i < count; i++) {
      const p = document.createElement("span");
      p.className = "rp-confetti-piece";
      p.style.left = Math.random() * 100 + "vw";
      p.style.animationDelay = (Math.random() * 120) + "ms";
      p.style.animationDuration = (900 + Math.random() * 900) + "ms";
      p.style.transform = `translateY(-20px) rotate(${Math.random() * 360}deg)`;
      p.style.opacity = String(0.9);
      p.style.background = `hsl(${Math.floor(Math.random() * 360)}, 90%, 60%)`;
      p.style.width = (6 + Math.random() * 6) + "px";
      p.style.height = (10 + Math.random() * 10) + "px";
      confettiWrap.appendChild(p);
    }

    setTimeout(() => confettiWrap.remove(), 1600);
  }

  function setFocus(on) {
    setClass("rp-focus", on);
    if (on) {
      const msg = document.getElementById("message");
      if (msg) msg.focus();
    }
  }

  function setMono(on) {
    setClass("rp-mono", on);
  }

  function setRepliesCollapsed(on) {
    setClass("rp-collapse", on);
  }

  // ----- Command runner -----
  function runCommand(raw) {
    const cmd = (raw || "").trim().toLowerCase();
    if (!cmd) return;

    switch (cmd) {
      // existing
      case "rainbow":
        title.classList.add("rp-rainbow");
        break;
      case "unrainbow":
      case "rainbow off":
      case "rainbowoff":
        title.classList.remove("rp-rainbow");
        break;

      // 1) mono
      case "mono":
        setMono(toggleClass("rp-mono"));
        break;
      case "unmono":
      case "mono off":
      case "monooff":
        setMono(false);
        break;

      // 3) focus
      case "focus":
        setFocus(toggleClass("rp-focus"));
        break;
      case "unfocus":
      case "focus off":
      case "focusoff":
        setFocus(false);
        break;

      // 4) party
      case "party":
        partyBurst();
        break;

      // 6) collapse / expand
      case "collapse":
        setRepliesCollapsed(true);
        break;
      case "expand":
        setRepliesCollapsed(false);
        break;

      // 8) typewriter
      case "typewriter":
        typewriterTitle();
        break;

      // 9) echo
      case "echo":
        toggleClass("rp-echo-on");
        updateEcho();
        break;
      case "unecho":
      case "echo off":
      case "echooff":
        setClass("rp-echo-on", false);
        updateEcho();
        break;

      default:
        // silent fail (more "big-tech" than alert)
        input.classList.add("rp-cmd-shake");
        setTimeout(() => input.classList.remove("rp-cmd-shake"), 320);
        break;
    }
  }

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      runCommand(input.value);
      input.value = "";
    }
  });
})();
