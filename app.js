
/* Msingi authentication: browser uses the public publishable key only. */
const SUPABASE_URL = "https://oezjcdouqzpsidcxuvzx.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_cHXFjZ1xnAKuXDPoitR2PQ_ZpIZNWxj";
const supabaseClient = window.supabase?.createClient ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) : null;
const authGate = document.querySelector("#authGate");
const authForm = document.querySelector("#authForm");
const authTitle = document.querySelector("#authTitle");
const authIntro = document.querySelector("#authIntro");
const authMessage = document.querySelector("#authMessage");
const authSubmit = document.querySelector("#authSubmit");
const authToggle = document.querySelector("#authToggle");
const businessNameField = document.querySelector("#businessNameField");
let authMode = "signin";
let currentUser = null;

function setAuthMode(mode) {
  authMode = mode;
  const creating = mode === "signup";
  const workspace = mode === "workspace";
  document.querySelector("#authEmail").closest(".field").hidden = workspace;
  document.querySelector("#authPassword").closest(".field").hidden = workspace;
  document.querySelector("#authEmail").required = !workspace;
  document.querySelector("#authPassword").required = !workspace;
  document.querySelector("#businessName").required = creating || workspace;
  authTitle.textContent = workspace ? "Name your workspace." : creating ? "Create your account." : "Welcome back.";
  authIntro.textContent = workspace ? "Your account is ready. Add the name of the shop you want to manage." : creating ? "Start a secure workspace for your shop." : "Sign in to access your business workspace.";
  authSubmit.textContent = workspace ? "Create workspace" : creating ? "Create account" : "Sign in";
  authToggle.hidden = workspace;
  authToggle.textContent = creating ? "Already have an account? Sign in" : "New to Msingi? Create an account";
  const showBusinessName = creating || workspace;
  businessNameField.hidden = !showBusinessName;
  businessNameField.style.display = showBusinessName ? "grid" : "none";
  authMessage.textContent = "";
}
authToggle.addEventListener("click", () => setAuthMode(authMode === "signin" ? "signup" : "signin"));
setAuthMode("signin");

async function showWorkspace(user) {
  currentUser = user;
  const { data: businesses, error } = await supabaseClient
    .from("businesses").select("id,name").eq("owner_id", user.id).limit(1);
  if (error) {
    authMessage.textContent = "We couldn't load your workspace: " + error.message;
    return;
  }
  if (!businesses.length) {
    setAuthMode("workspace");
    return;
  }
  authGate.hidden = true;
  const profileName = user.email ? user.email.split("@")[0] : "Business owner";
  document.querySelectorAll(".profile strong").forEach(el => el.textContent = profileName);
  document.querySelectorAll(".profile small").forEach(el => el.textContent = "Signed in");
}
authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  authMessage.textContent = "";
  authSubmit.disabled = true;
  authSubmit.textContent = "Please wait...";
  const email = document.querySelector("#authEmail").value.trim();
  const password = document.querySelector("#authPassword").value;
  try {
    if (!supabaseClient) throw new Error("The account service did not load. Check your internet connection, then refresh the page.");
    if (authMode === "workspace") {
      const businessName = document.querySelector("#businessName").value.trim();
      if (!businessName) throw new Error("Enter your business name.");
      const { error } = await supabaseClient.from("businesses").insert({
        owner_id: currentUser.id, name: businessName, currency: "KES"
      });
      if (error) throw error;
      authGate.hidden = true;
      document.querySelectorAll(".profile strong").forEach(el => el.textContent = currentUser.email.split("@")[0]);
      document.querySelectorAll(".profile small").forEach(el => el.textContent = "Signed in");
    } else if (authMode === "signup") {
      const businessName = document.querySelector("#businessName").value.trim();
      if (!businessName) throw new Error("Enter your business name.");
      const { data, error } = await supabaseClient.auth.signUp({ email, password });
      if (error) throw error;
      if (!data.session) {
        authMessage.style.color = "#347a55";
        authMessage.textContent = "Account created. Check your email to confirm it, then return here and sign in.";
        return;
      }
      await showWorkspace(data.user);
    } else {
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await showWorkspace(data.user);
    };
  } catch (error) {
    authMessage.style.color = "#b45c42";
    authMessage.textContent = error.message || "Something went wrong. Please try again.";
  } finally {
    authSubmit.disabled = false;
    authSubmit.textContent = authMode === "workspace" ? "Create workspace" : authMode === "signup" ? "Create account" : "Sign in";
  }
});

(async function initialiseAuth() {
  try {
    if (!supabaseClient) throw new Error("Supabase library did not load. Check your internet connection and refresh.");
    const { data: { session }, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    if (session && session.user) {
      await showWorkspace(session.user);
    } else {
      authGate.hidden = false;
    }
    supabaseClient.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        currentUser = null;
        authGate.hidden = false;
        setAuthMode("signin");
      }
    });
  } catch (error) {
    authGate.hidden = false;
    authMessage.textContent = error.message || "Msingi couldn't connect to its account service. Refresh and try again.";
    console.error("Msingi authentication initialisation:", error);
  }
})();

/* Dashboard interactions restored from the original working version. */
const $ = (selector) => document.querySelector(selector);

const modalBackdrop = $("#modalBackdrop");
const modalTitle = $("#modalTitle");
const modalFields = $("#modalFields");
const formMessage = $("#formMessage");
const actionForm = $("#actionForm");

const products = [
  { name: "Maize flour 2kg", stock: 18, price: 165, code: "M", tone: "maize" },
  { name: "Fresh milk 500ml", stock: 6, price: 65, code: "F", tone: "milk" },
  { name: "Sugar 1kg", stock: 24, price: 180, code: "S", tone: "sugar" },
  { name: "Bread 400g", stock: 4, price: 70, code: "B", tone: "bread" }
];

let currentAction = "sale";
let totalSales = 8450;
let salesCount = 3;

const money = (amount) => "KSh " + Number(amount).toLocaleString("en-KE");

function updateDate() {
  const now = new Date();
  $("#todayLabel").textContent = now.toLocaleDateString("en-KE", {
    weekday: "short", day: "numeric", month: "short", year: "numeric"
  });
}
updateDate();

function renderInventory() {
  $("#inventoryRows").innerHTML = products.slice(0, 5).map((product) => {
    const low = product.stock <= 7;
    return `<tr>
      <td><span class="product-avatar ${product.tone}">${escapeHTML(product.code)}</span><span class="product-name">${escapeHTML(product.name)}</span></td>
      <td>${product.stock} units</td><td>${money(product.price)}</td>
      <td><span class="status-pill ${low ? "low" : "healthy"}">${low ? "Low stock" : "In stock"}</span></td>
    </tr>`;
  }).join("");
  $("#stockCount").textContent = products.reduce((sum, p) => sum + p.stock, 0);
  $("#lowStockCount").textContent = products.filter(p => p.stock <= 7).length;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[char]));
}

function openModal(type) {
  currentAction = type;
  formMessage.textContent = "";
  const configs = {
    sale: {
      title: "Record a sale",
      fields: `
        <div class="field"><label for="saleAmount">Sale amount (KSh)</label><input id="saleAmount" name="amount" type="number" min="1" step="1" placeholder="e.g. 650" required></div>
        <div class="field"><label for="saleItems">Number of items</label><input id="saleItems" name="items" type="number" min="1" step="1" value="1" required></div>
        <div class="field"><label for="saleMethod">Payment method</label><select id="saleMethod" name="method"><option>Cash</option><option>M-Pesa</option><option>Card</option><option>Other</option></select></div>`
    },
    product: {
      title: "Add a product",
      fields: `
        <div class="field"><label for="productName">Product name</label><input id="productName" name="name" placeholder="e.g. Cooking oil 1L" required></div>
        <div class="field"><label for="productStock">Opening stock (units)</label><input id="productStock" name="stock" type="number" min="0" step="1" placeholder="e.g. 12" required></div>
        <div class="field"><label for="productPrice">Selling price (KSh)</label><input id="productPrice" name="price" type="number" min="1" step="1" placeholder="e.g. 250" required></div>`
    },
    expense: {
      title: "Add an expense",
      fields: `
        <div class="field"><label for="expenseName">Expense description</label><input id="expenseName" name="name" placeholder="e.g. Shop electricity" required></div>
        <div class="field"><label for="expenseAmount">Amount (KSh)</label><input id="expenseAmount" name="amount" type="number" min="1" step="1" placeholder="e.g. 500" required></div>
        <div class="field"><label for="expenseCategory">Category</label><select id="expenseCategory" name="category"><option>Utilities</option><option>Transport</option><option>Restocking</option><option>Rent</option><option>Other</option></select></div>`
    }
  };
  const config = configs[type];
  modalTitle.textContent = config.title;
  modalFields.innerHTML = config.fields;
  $("#saveAction").textContent = type === "sale" ? "Save sale" : type === "product" ? "Add product" : "Save expense";
  modalBackdrop.hidden = false;
  document.body.style.overflow = "hidden";
  const firstInput = modalFields.querySelector("input");
  if (firstInput) firstInput.focus();
}

function closeModal() {
  modalBackdrop.hidden = true;
  document.body.style.overflow = "";
  actionForm.reset();
}

$("#recordSaleButton").addEventListener("click", () => openModal("sale"));
$("#quickSaleButton").addEventListener("click", () => openModal("sale"));
$("#addProductButton").addEventListener("click", () => openModal("product"));
$("#addExpenseButton").addEventListener("click", () => openModal("expense"));
$("#closeModal").addEventListener("click", closeModal);
$("#cancelModal").addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", event => {
  if (event.target === modalBackdrop) closeModal();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !modalBackdrop.hidden) closeModal();
});

actionForm.addEventListener("submit", event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(actionForm).entries());

  if (currentAction === "product") {
    const productName = data.name.trim();
    if (!productName) return;
    products.unshift({
      name: productName,
      stock: Number(data.stock),
      price: Number(data.price),
      code: productName.charAt(0).toUpperCase(),
      tone: "sugar"
    });
    renderInventory();
    formMessage.textContent = "Product added to this demo session.";
    setTimeout(closeModal, 700);
  }

  if (currentAction === "sale") {
    const amount = Number(data.amount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    totalSales += amount;
    salesCount += 1;
    $("#todaySales").textContent = money(totalSales);
    const row = document.createElement("div");
    row.className = "transaction-row";
    row.innerHTML = `<div class="transaction-symbol">↗</div><div class="transaction-info"><strong>Walk-in customer</strong><small>Just now · ${Number(data.items)} item(s) · ${escapeHTML(data.method)}</small></div><strong class="transaction-amount">+ ${money(amount)}</strong><span class="paid-tag">Paid</span>`;
    $("#transactionList").prepend(row);
    formMessage.textContent = "Sale recorded in this demo session.";
    setTimeout(closeModal, 700);
  }

  if (currentAction === "expense") {
    formMessage.textContent = "Expense captured in this demo session. Expense history is coming next.";
    setTimeout(closeModal, 900);
  }
});

$("#viewInventoryButton").addEventListener("click", () => {
  document.querySelector("#inventory").scrollIntoView({ behavior: "smooth" });
});
$("#allSalesButton").addEventListener("click", () => {
  document.querySelector("#reports").scrollIntoView({ behavior: "smooth" });
});

$("#menuButton").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
document.querySelectorAll(".nav-link").forEach(link => {
  link.addEventListener("click", () => {
    document.querySelectorAll(".nav-link").forEach(item => item.classList.remove("active"));
    link.classList.add("active");
    $("#sidebar").classList.remove("open");
  });
});

renderInventory();