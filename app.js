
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
let currentBusinessId = null;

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
    currentBusinessId = null;
    setAuthMode("workspace");
    return;
  }
  currentBusinessId = businesses[0].id;
  await loadProductsFromDatabase();
  await loadSalesFromDatabase();
  await loadExpensesFromDatabase();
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
      const { data: business, error } = await supabaseClient.from("businesses").insert({
        owner_id: currentUser.id, name: businessName, currency: "KES"
      }).select("id").single();
      if (error) throw error;
      currentBusinessId = business.id;
      await loadProductsFromDatabase();
      await loadSalesFromDatabase();
  await loadExpensesFromDatabase();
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

let products = [];

let currentAction = "sale";
let totalSales = 0;
let salesCount = 0;

const money = (amount) => "KSh " + Number(amount).toLocaleString("en-KE");

function updateDate() {
  const now = new Date();
  $("#todayLabel").textContent = now.toLocaleDateString("en-KE", {
    weekday: "short", day: "numeric", month: "short", year: "numeric"
  });
}
updateDate();

async function loadProductsFromDatabase() {
  if (!currentBusinessId) return;
  const { data, error } = await supabaseClient
    .from("products")
    .select("id,name,sku,category,cost_price,selling_price,stock_quantity,low_stock_level")
    .eq("business_id", currentBusinessId)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Could not load products:", error);
    alert("Msingi couldn't load your saved products: " + error.message);
    return;
  }
  products = data.map(item => ({
    id: item.id,
    name: item.name,
    stock: item.stock_quantity,
    price: Number(item.selling_price),
    lowStockLevel: item.low_stock_level,
    code: item.name.charAt(0).toUpperCase(),
    tone: "sugar"
  }));
  renderInventory();

}

let chartPeriodDays = 7;

function renderPaymentCharts(sales) {
  const periodStart = new Date();
  periodStart.setHours(0, 0, 0, 0);
  periodStart.setDate(periodStart.getDate() - (chartPeriodDays - 1));
  const dateKey = date => date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  const dailyTotals = {};
  const methods = { cash: 0, mpesa: 0, card: 0, other: 0 };

  for (let i = 0; i < chartPeriodDays; i++) {
    const day = new Date(periodStart);
    day.setDate(periodStart.getDate() + i);
    dailyTotals[dateKey(day)] = 0;
  }

  sales.forEach(sale => {
    const soldAt = new Date(sale.sold_at);
    const key = dateKey(soldAt);
    const amount = Number(sale.total_amount) || 0;
    if (Object.prototype.hasOwnProperty.call(dailyTotals, key)) {
      dailyTotals[key] += amount;
      const method = String(sale.payment_method || "other").toLowerCase();
      if (Object.prototype.hasOwnProperty.call(methods, method)) methods[method] += amount;
      else methods.other += amount;
    }
  });

  const labels = Object.keys(dailyTotals).map(day =>
    new Date(day + "T00:00:00").toLocaleDateString("en-KE", { day: "numeric", month: "short" })
  );
  const values = Object.values(dailyTotals);
  const maxSales = Math.max(...values, 1);
  const lineWidth = 640, lineHeight = 220, left = 62, right = 18, top = 18, bottom = 42;
  const plotWidth = lineWidth - left - right, plotHeight = lineHeight - top - bottom;
  const xAt = index => left + (values.length === 1 ? plotWidth / 2 : index * plotWidth / (values.length - 1));
  const yAt = value => top + plotHeight - (value / maxSales) * plotHeight;
  const points = values.map((value, index) => xAt(index) + "," + yAt(value)).join(" ");
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map(fraction => {
    const y = top + plotHeight - fraction * plotHeight;
    const amount = maxSales * fraction;
    return '<line x1="' + left + '" y1="' + y + '" x2="' + (lineWidth - right) + '" y2="' + y + '" stroke="#e8eee9" stroke-width="1"/>' +
      '<text x="' + (left - 9) + '" y="' + (y + 4) + '" text-anchor="end" fill="#718078" font-size="10">' + amount.toLocaleString("en-KE", { maximumFractionDigits: 0 }) + '</text>';
  }).join("");
  const xLabels = labels.map((label, index) =>
    '<text x="' + xAt(index) + '" y="' + (lineHeight - 12) + '" text-anchor="middle" fill="#718078" font-size="10">' + label + '</text>'
  ).join("");
  const dots = values.map((value, index) =>
    '<circle cx="' + xAt(index) + '" cy="' + yAt(value) + '" r="4" fill="#2f8b62"><title>' + labels[index] + ': ' + money(value) + '</title></circle>'
  ).join("");
  const lineSvg = '<svg viewBox="0 0 ' + lineWidth + ' ' + lineHeight + '" role="img" aria-label="Sales revenue line chart" preserveAspectRatio="none">' +
    gridLines + '<polygon points="' + left + ',' + (top + plotHeight) + ' ' + points + ' ' + (lineWidth - right) + ',' + (top + plotHeight) + '" fill="rgba(47,139,98,.10)"/>' +
    '<polyline points="' + points + '" fill="none" stroke="#2f8b62" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' + dots + xLabels + '</svg>';
  $("#salesLineChart").innerHTML = lineSvg;

  const methodLabels = ["Cash", "M-Pesa", "Card", "Other"];
  const methodValues = [methods.cash, methods.mpesa, methods.card, methods.other];
  const maxMethod = Math.max(...methodValues, 1);
  const barWidth = 520, barHeight = 220, barLeft = 72, barRight = 20, barTop = 18, barBottom = 38;
  const barPlotWidth = barWidth - barLeft - barRight, barPlotHeight = barHeight - barTop - barBottom;
  const barColors = ["#6b9b7c", "#4e86bd", "#9a83bd", "#d49b59"];
  const barGrid = [0, 0.25, 0.5, 0.75, 1].map(fraction => {
    const x = barLeft + fraction * barPlotWidth;
    return '<line x1="' + x + '" y1="' + barTop + '" x2="' + x + '" y2="' + (barHeight - barBottom) + '" stroke="#e8eee9"/>' +
      '<text x="' + x + '" y="' + (barHeight - 12) + '" text-anchor="middle" fill="#718078" font-size="10">' +
      (maxMethod * fraction).toLocaleString("en-KE", { maximumFractionDigits: 0 }) + '</text>';
  }).join("");
  const bars = methodValues.map((value, index) => {
    const y = barTop + index * 43 + 3;
    const width = value / maxMethod * barPlotWidth;
    return '<text x="' + (barLeft - 10) + '" y="' + (y + 14) + '" text-anchor="end" fill="#53645a" font-size="11">' + methodLabels[index] + '</text>' +
      '<rect x="' + barLeft + '" y="' + y + '" width="' + Math.max(width, value > 0 ? 2 : 0) + '" height="21" rx="5" fill="' + barColors[index] + '"><title>' + methodLabels[index] + ': ' + money(value) + '</title></rect>' +
      '<text x="' + Math.min(barLeft + width + 7, barWidth - 5) + '" y="' + (y + 14) + '" fill="#53645a" font-size="10">' + (value ? value.toLocaleString("en-KE") : "0") + '</text>';
  }).join("");
  $("#paymentBarChart").innerHTML = '<svg viewBox="0 0 ' + barWidth + ' ' + barHeight + '" role="img" aria-label="Payments by method bar chart" preserveAspectRatio="none">' + barGrid + bars + '</svg>';
}

async function loadSalesFromDatabase() {
  if (!currentBusinessId) return;
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const { data, error } = await supabaseClient.from("sales").select("id,total_amount,payment_method,notes,sold_at").eq("business_id", currentBusinessId).order("sold_at", { ascending: false });
  if (error) { console.error("Could not load sales:", error); return; }
  const todaySalesRows = data.filter(sale => new Date(sale.sold_at) >= startOfDay);
  totalSales = todaySalesRows.reduce((sum, sale) => sum + Number(sale.total_amount), 0);
  salesCount = todaySalesRows.length;
  $("#todaySales").textContent = money(totalSales);
  $("#transactionList").innerHTML = data.length ? data.slice(0, 5).map(sale => {
    const when = new Date(sale.sold_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" });
    const method = sale.payment_method === "mpesa" ? "M-Pesa" : sale.payment_method.charAt(0).toUpperCase() + sale.payment_method.slice(1);
    return '<div class="transaction-row"><div class="transaction-symbol">+</div><div class="transaction-info"><strong>Walk-in customer</strong><small>' + when + ' - ' + escapeHTML(method) + '</small></div><strong class="transaction-amount">+ ' + money(sale.total_amount) + '</strong><span class="paid-tag">Recorded</span></div>';
  }).join("") : '<p class="muted">No sales recorded yet.</p>';
  renderPaymentCharts(data);
}

async function loadExpensesFromDatabase() {
  if (!currentBusinessId) return;
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const { data, error } = await supabaseClient.from("expenses").select("id,description,category,amount,spent_at").eq("business_id", currentBusinessId).order("spent_at", { ascending: false });
  if (error) { console.error("Could not load expenses:", error); return; }
  const todayTotal = data.filter(item => new Date(item.spent_at) >= startOfDay).reduce((sum, item) => sum + Number(item.amount), 0);
  const expenseValue = $("#expensesToday");
  if (expenseValue) expenseValue.textContent = money(todayTotal);
}

function renderInventory() {
  $("#inventoryRows").innerHTML = products.length ? products.slice(0, 5).map((product) => {
    const low = product.stock <= 7;
    return `<tr>
      <td><span class="product-avatar ${product.tone}">${escapeHTML(product.code)}</span><span class="product-name">${escapeHTML(product.name)}</span></td>
      <td>${product.stock} units</td><td>${money(product.price)}</td>
      <td><span class="status-pill ${low ? "low" : "healthy"}">${low ? "Low stock" : "In stock"}</span></td>
    </tr>`;
  }).join("") : '<tr><td colspan="4">No products yet. Add your first product to get started.</td></tr>';
  $("#stockCount").textContent = products.reduce((sum, p) => sum + p.stock, 0);
  $("#lowStockCount").textContent = products.filter(p => p.stock <= (p.lowStockLevel ?? 5)).length;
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
        <div class="field"><label for="saleProduct">Product</label><select id="saleProduct" name="product" required><option value="">Choose a product</option>${products.map(product => '<option value="' + escapeHTML(product.id) + '">' + escapeHTML(product.name) + ' — ' + money(product.price) + ' (Stock: ' + product.stock + ')</option>').join("")}</select></div>
        <div class="field"><label for="saleQuantity">Quantity</label><input id="saleQuantity" name="quantity" type="number" min="1" step="1" value="1" required></div>
        <p id="saleTotalPreview" class="muted">Select a product to calculate the total.</p>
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
  if (type === "sale") {
    const productSelect = $("#saleProduct");
    const quantityInput = $("#saleQuantity");
    const preview = $("#saleTotalPreview");
    const updatePreview = () => {
      const product = products.find(item => item.id === productSelect.value);
      const quantity = Number(quantityInput.value);
      if (!product) {
        preview.textContent = "Select a product to calculate the total.";
        return;
      }
      if (!Number.isInteger(quantity) || quantity < 1) {
        preview.textContent = "Enter a valid quantity.";
        return;
      }
      preview.textContent = "Sale total: " + money(product.price * quantity) + " · Available stock: " + product.stock;
    };
    productSelect.addEventListener("change", updatePreview);
    quantityInput.addEventListener("input", updatePreview);
  }
  const firstInput = modalFields.querySelector("input, select");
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

actionForm.addEventListener("submit", async event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(actionForm).entries());

  if (currentAction === "product") {
    const productName = data.name.trim();
    const stock = Number(data.stock);
    const price = Number(data.price);
    if (!productName || !Number.isInteger(stock) || stock < 0 || !Number.isFinite(price) || price <= 0) {
      formMessage.textContent = "Enter a valid name, whole-number stock quantity and selling price.";
      return;
    }
    if (!currentBusinessId) {
      formMessage.textContent = "Your business workspace isn't ready. Please sign out and sign in again.";
      return;
    }
    const saveButton = $("#saveAction");
    saveButton.disabled = true;
    saveButton.textContent = "Saving...";
    formMessage.textContent = "";
    try {
      const { data: savedProduct, error } = await supabaseClient.from("products").insert({
        business_id: currentBusinessId,
        name: productName,
        stock_quantity: stock,
        selling_price: price,
        cost_price: 0,
        category: "General",
        low_stock_level: 5
      }).select("id,name,selling_price,stock_quantity,low_stock_level").single();
      if (error) throw error;
      products.unshift({
        id: savedProduct.id,
        name: savedProduct.name,
        stock: savedProduct.stock_quantity,
        price: Number(savedProduct.selling_price),
        lowStockLevel: savedProduct.low_stock_level,
        code: savedProduct.name.charAt(0).toUpperCase(),
        tone: "sugar"
      });
      renderInventory();
      formMessage.textContent = "Product saved to your Msingi workspace.";
      setTimeout(closeModal, 900);
    } catch (error) {
      formMessage.textContent = "Couldn't save product: " + error.message;
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Add product";
    }
    return;
  }

  if (currentAction === "sale") {
    const productId = data.product;
    const quantity = Number(data.quantity);
    const paymentMethod = data.method.toLowerCase() === "m-pesa" ? "mpesa" : data.method.toLowerCase();
    const selectedProduct = products.find(product => product.id === productId);

    if (!selectedProduct) {
      formMessage.textContent = "Choose a product from your inventory.";
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      formMessage.textContent = "Enter a valid whole-number quantity.";
      return;
    }
    if (quantity > selectedProduct.stock) {
      formMessage.textContent = "Not enough stock. Only " + selectedProduct.stock + " unit(s) are available.";
      return;
    }
    if (!currentBusinessId) {
      formMessage.textContent = "Your workspace is not ready. Please sign in again.";
      return;
    }

    const saveButton = $("#saveAction");
    saveButton.disabled = true;
    saveButton.textContent = "Recording...";
    formMessage.textContent = "";
    try {
      const { data: savedSale, error } = await supabaseClient.rpc("record_product_sale", {
        p_business_id: currentBusinessId,
        p_product_id: productId,
        p_quantity: quantity,
        p_payment_method: paymentMethod
      });
      if (error) throw error;
      const confirmedSale = Array.isArray(savedSale) ? savedSale[0] : savedSale;
      if (!confirmedSale || !confirmedSale.sale_id) {
        throw new Error("The database did not confirm the sale.");
      }
      await loadProductsFromDatabase();
      await loadSalesFromDatabase();
  await loadExpensesFromDatabase();
      formMessage.textContent = "Sale saved. " + confirmedSale.product_name + " stock is now " + confirmedSale.new_stock + ".";
      setTimeout(closeModal, 1400);
    } catch (error) {
      formMessage.textContent = "Could not record sale: " + error.message;
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Save sale";
    }
    return;
  }

  if (currentAction === "expense") {
    const description = data.name.trim();
    const amount = Number(data.amount);
    if (!description || !Number.isFinite(amount) || amount <= 0) {
      formMessage.textContent = "Enter a description and a valid amount.";
      return;
    }
    if (!currentBusinessId) {
      formMessage.textContent = "Your workspace is not ready. Please sign in again.";
      return;
    }
    const saveButton = $("#saveAction");
    saveButton.disabled = true;
    saveButton.textContent = "Saving...";
    formMessage.textContent = "";
    try {
      const { error } = await supabaseClient.from("expenses").insert({
        business_id: currentBusinessId,
        description,
        amount,
        category: data.category
      });
      if (error) throw error;
      await loadExpensesFromDatabase();
      formMessage.textContent = "Expense saved to your business records.";
      setTimeout(closeModal, 1000);
    } catch (error) {
      formMessage.textContent = "Couldn't save expense: " + error.message;
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Save expense";
    }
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

$("#chartPeriod").addEventListener("change", event => {
  chartPeriodDays = Number(event.target.value) === 30 ? 30 : 7;
  loadSalesFromDatabase();
});
