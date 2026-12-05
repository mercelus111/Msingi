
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
