const loginForm = document.getElementById("loginForm");
const errorMsg = document.getElementById("errorMsg");

// Toggle password visibility on login page
window.toggleLoginPasswordVisibility = () => {
  const passwordInput = document.getElementById("password");
  const toggleBtn = document.getElementById("toggleLoginPasswordBtn");
  
  if (!passwordInput || !toggleBtn) return;
  
  if (passwordInput.type === "password") {
    passwordInput.type = "text";
    toggleBtn.textContent = "🙈";
    toggleBtn.title = "Hide password";
  } else {
    passwordInput.type = "password";
    toggleBtn.textContent = "👁️";
    toggleBtn.title = "Show password";
  }
};

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;
  const submitBtn = loginForm.querySelector('button[type="submit"]');
  
  // Add loading state
  submitBtn.classList.add("loading");
  submitBtn.disabled = true;
  errorMsg.textContent = "";

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email, password
    });

    if (error) {
      submitBtn.classList.remove("loading");
      submitBtn.disabled = false;
      errorMsg.textContent = error.message;
      // Shake animation on error
      loginForm.style.animation = "shake 0.5s ease-in-out";
      setTimeout(() => {
        loginForm.style.animation = "";
      }, 500);
    } else {
      // Success animation
      submitBtn.style.background = "#ffffff";
      submitBtn.style.color = "#000000";
      setTimeout(() => {
        localStorage.setItem("adminToken", data.session.access_token);
        window.location.href = "admin.html";
      }, 300);
    }
  } catch (err) {
    submitBtn.classList.remove("loading");
    submitBtn.disabled = false;
    errorMsg.textContent = "An unexpected error occurred. Please try again.";
  }
});
