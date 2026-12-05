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