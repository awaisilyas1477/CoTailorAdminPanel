// Check admin token
if (!localStorage.getItem("adminToken")) {
  window.location.href = "index.html";
}

// Load sidebar
fetch("components/sidebar.html")
  .then(res => res.text())
  .then(html => {
    document.getElementById("sidebar").innerHTML = html;
    initializeNavigation();
    initializeLogout();
    // Show users section by default after sidebar loads
    showSection("users");
  })
  .catch(err => {
    console.error("Error loading sidebar:", err);
    // Show users section even if sidebar fails to load
    showSection("users");
  });

// Navigation
function initializeNavigation() {
  const navLinks = document.querySelectorAll(".nav-link");
  navLinks.forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const section = link.getAttribute("data-section");
      showSection(section);
      
      navLinks.forEach(l => l.classList.remove("active"));
      link.classList.add("active");
    });
  });
}

// Logout functionality
function initializeLogout() {
  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", (e) => {
      e.preventDefault();
      localStorage.removeItem("adminToken");
      window.location.href = "index.html";
    });
  }
}

function showSection(section) {
  document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
  if (section === "users") {
    document.getElementById("usersSection").classList.add("active");
    loadUsers();
  } else if (section === "products") {
    document.getElementById("productsSection").classList.add("active");
    loadProducts();
  } else if (section === "orders") {
    document.getElementById("ordersSection").classList.add("active");
    loadOrders();
  } else if (section === "reviews") {
    document.getElementById("reviewsSection").classList.add("active");
    loadProductReviews();
  } else if (section === "addresses") {
    document.getElementById("addressesSection").classList.add("active");
    loadAddresses();
  } else if (section === "cart") {
    document.getElementById("cartSection").classList.add("active");
    loadCartItems();
  }
}

// ========== USER MANAGEMENT ==========

const usersContainer = document.getElementById("usersContainer");
const addUserBtn = document.getElementById("addUserBtn");
const userModal = document.getElementById("userModal");
const userForm = document.getElementById("userForm");
let editingUserId = null;

// Load users from profiles table
async function loadUsers() {
  try {
    // Load profiles (which extends auth.users)
    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (profilesError) {
      console.error("Error loading profiles:", profilesError);
      usersContainer.innerHTML = `
        <div class="error">
          <h3>Error Loading Profiles</h3>
          <p><strong>Error:</strong> ${profilesError.message}</p>
          <p style="margin-top: 15px;">This is likely due to Row Level Security (RLS) policies.</p>
          <p>To fix this, you need to either:</p>
          <ul style="text-align: left; margin: 15px 0; padding-left: 30px;">
            <li>Use Supabase Service Role Key (bypasses RLS)</li>
            <li>Add an admin policy to allow viewing all profiles</li>
          </ul>
        </div>
      `;
      return;
    }
    
    if (profiles && profiles.length > 0) {
      console.log("Loaded profiles:", profiles.length);
      
      // Try to get auth user data if admin API is available
      // Note: This will fail with anon key, but that's OK - we'll use profiles only
      try {
        const { data: authUsers, error: authError } = await supabase.auth.admin.listUsers();
        if (!authError && authUsers && authUsers.users) {
          // Merge profile data with auth user data
          const mergedUsers = profiles.map(profile => {
            const authUser = authUsers.users.find(u => u.id === profile.id);
            return {
              ...profile,
              ...authUser,
              email: authUser?.email || profile.email,
              created_at: authUser?.created_at || profile.created_at
            };
          });
          displayUsers(mergedUsers);
          return;
        }
      } catch (err) {
        // Admin API not available (using anon key) - this is expected and OK
        // Silently continue to use profiles only
      }
      
      // Display profiles directly
      displayUsers(profiles);
      return;
    } else if (profiles && profiles.length === 0) {
      usersContainer.innerHTML = `<p class="empty-state">No users found in profiles table. Add your first user!</p>`;
      return;
    }
  } catch (err) {
    console.error("Exception loading profiles:", err);
    usersContainer.innerHTML = `
      <div class="error">
        <h3>Error Loading Users</h3>
        <p><strong>Error:</strong> ${err.message}</p>
      </div>
    `;
    return;
  }
  
  // Fallback: try admin API (will fail with anon key, that's OK)
  try {
    const { data: users, error } = await supabase.auth.admin.listUsers();
    if (!error && users && users.users) {
      displayUsers(users.users);
      return;
    }
  } catch (err) {
    // Admin API not available (using anon key) - silently continue
  }
  
  // If all fail, show helpful message
  usersContainer.innerHTML = `
    <div class="error">
      <h3>No Users Found</h3>
      <p>No users found in the profiles table.</p>
      <p style="margin-top: 15px;">To enable user management:</p>
      <ul style="text-align: left; margin: 15px 0; padding-left: 30px;">
        <li>Run <code>complete_admin_rls_policies.sql</code> in Supabase SQL Editor</li>
        <li>Or use Supabase Service Role Key for full Admin API access</li>
      </ul>
      <p style="margin-top: 15px; font-size: 12px; color: #7f8c8d;">
        <strong>Note:</strong> The "not_admin" error in console is expected when using anon key. It's been handled gracefully.
      </p>
    </div>
  `;
}

function displayUsers(users) {
  if (!users || users.length === 0) {
    usersContainer.innerHTML = `<p class="empty-state">No users found. Add your first user!</p>`;
    return;
  }

  usersContainer.innerHTML = "";
  users.forEach(user => {
    const div = document.createElement("div");
    div.classList.add("card", "user-card");
    
    const avatar = user.avatar_url 
      ? `<img src="${user.avatar_url}" alt="${user.full_name || 'User'}" class="user-avatar" onerror="this.style.display='none'">`
      : `<div class="user-avatar-placeholder">${(user.full_name || user.email || 'U').charAt(0).toUpperCase()}</div>`;
    
    const createdDate = user.created_at 
      ? new Date(user.created_at).toLocaleDateString() 
      : "N/A";
    const lastLogin = user.last_login_at 
      ? new Date(user.last_login_at).toLocaleDateString() 
      : "Never";
    
    div.innerHTML = `
      <div class="card-header" style="display: flex; align-items: center; gap: 12px;">
        ${avatar}
        <div style="flex: 1;">
          <h3>${user.full_name || user.email || "User"}</h3>
          <p style="color: #7f8c8d; font-size: 12px; margin: 0;">${user.email || "N/A"}</p>
        </div>
      </div>
      <div class="card-body">
        <div class="user-info-grid">
          <p><strong>📧 Email:</strong> ${user.email || "N/A"}</p>
          <p><strong>📞 Phone:</strong> ${user.phone_number || "N/A"}</p>
          ${user.gender ? `<p><strong>👤 Gender:</strong> ${user.gender}</p>` : ''}
          ${user.date_of_birth ? `<p><strong>🎂 DOB:</strong> ${new Date(user.date_of_birth).toLocaleDateString()}</p>` : ''}
          ${user.preferred_language ? `<p><strong>🌐 Language:</strong> ${user.preferred_language.toUpperCase()}</p>` : ''}
          <p><strong>📅 Created:</strong> ${createdDate}</p>
          <p><strong>🔐 Last Login:</strong> ${lastLogin}</p>
          ${user.login_count !== undefined ? `<p><strong>🔢 Login Count:</strong> ${user.login_count || 0}</p>` : ''}
        </div>
        <div class="notification-badges" style="margin-top: 12px; display: flex; gap: 8px; flex-wrap: wrap;">
          ${user.email_notifications ? '<span class="badge badge-notification">📧 Email</span>' : ''}
          ${user.sms_notifications ? '<span class="badge badge-notification">📱 SMS</span>' : ''}
        </div>
      </div>
      <div class="card-actions">
        <button class="btn-edit" onclick="editUser('${user.id}')">Edit</button>
        <button class="btn-delete" onclick="deleteUser('${user.id}')">Delete</button>
      </div>
    `;
    usersContainer.appendChild(div);
  });
}

// Open user modal
addUserBtn.addEventListener("click", () => {
  editingUserId = null;
  userForm.reset();
  document.getElementById("userPassword").required = true;
  document.getElementById("userModalTitle").textContent = "Add User";
  userModal.style.display = "flex";
});

// Toggle password visibility
window.togglePasswordVisibility = () => {
  const passwordInput = document.getElementById("userPassword");
  const toggleBtn = document.getElementById("togglePasswordBtn");
  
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

// Close user modal
window.closeUserModal = () => {
  userModal.style.display = "none";
  editingUserId = null;
  userForm.reset();
  // Reset password visibility when closing
  const passwordInput = document.getElementById("userPassword");
  const toggleBtn = document.getElementById("togglePasswordBtn");
  if (passwordInput) {
    passwordInput.type = "password";
  }
  if (toggleBtn) {
    toggleBtn.textContent = "👁️";
    toggleBtn.title = "Show password";
  }
};

document.querySelectorAll("#userModal .close").forEach(btn => {
  btn.onclick = closeUserModal;
});

window.onclick = (e) => {
  if (e.target == userModal) closeUserModal();
  if (e.target == productModal) closeProductModal();
  if (e.target == orderModal) closeOrderModal();
  if (e.target == orderViewModal) closeOrderViewModal();
  if (e.target == brandModal) closeBrandModal();
  if (e.target == sizeModal) closeSizeModal();
  if (e.target == colorModal) closeColorModal();
  if (e.target == variantModal) closeVariantModal();
};

// Add/Edit user
userForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const formData = new FormData(userForm);
  
  const profileData = {
    email: formData.get("email"),
    full_name: formData.get("full_name") || null,
    phone_number: formData.get("phone_number") || null,
    avatar_url: formData.get("avatar_url") || null,
    date_of_birth: formData.get("date_of_birth") || null,
    gender: formData.get("gender") || null,
    preferred_language: formData.get("preferred_language") || "en",
    email_notifications: formData.get("email_notifications") ? true : false,
    sms_notifications: formData.get("sms_notifications") ? true : false
  };

  try {
    if (editingUserId) {
      // Update user
      let updateSuccess = false;
      
      // Try admin API first to update auth user (will fail with anon key, that's OK)
      try {
        const updateData = {
          email: profileData.email,
          user_metadata: {
            full_name: profileData.full_name,
            phone_number: profileData.phone_number,
            avatar_url: profileData.avatar_url
          }
        };
        
        const { error: authError } = await supabase.auth.admin.updateUserById(
          editingUserId,
          updateData
        );
        
        if (!authError) {
          updateSuccess = true;
          if (formData.get("password")) {
            await supabase.auth.admin.updateUserById(editingUserId, {
              password: formData.get("password")
            });
          }
        }
      } catch (err) {
        // Admin API not available (using anon key) - silently continue to profile update
      }
      
      // Update profile table
      const { error: profileError } = await supabase
        .from("profiles")
        .update(profileData)
        .eq("id", editingUserId);
      
      if (profileError) throw profileError;
    } else {
      // Create new user
      let userId = null;
      
      // Try admin API first to create auth user (will fail with anon key, that's OK)
      try {
        const { data: newUser, error: authError } = await supabase.auth.admin.createUser({
          email: profileData.email,
          password: formData.get("password"),
          user_metadata: {
            full_name: profileData.full_name,
            phone_number: profileData.phone_number,
            avatar_url: profileData.avatar_url
          }
        });
        
        if (!authError && newUser && newUser.user) {
          userId = newUser.user.id;
        }
      } catch (err) {
        // Admin API not available (using anon key)
        // We'll create profile only - user will need to sign up through normal flow
        Swal.fire({
          icon: 'warning',
          title: 'Limited User Creation',
          html: `Cannot create auth user without Service Role Key.<br><br>Profile will be created, but user must sign up through the normal registration flow to get an auth account.<br><br>To create full users, use Supabase Service Role Key.`,
          confirmButtonColor: '#f39c12',
          timer: 5000
        });
        // Continue to create profile only
      }
      
      // Profile should be created automatically by trigger, but update it with additional data
      if (userId) {
        const { error: profileError } = await supabase
          .from("profiles")
          .update(profileData)
          .eq("id", userId);
        
        if (profileError) {
          // If update fails, profile might not exist yet, try insert
          const { error: insertError } = await supabase
            .from("profiles")
            .insert([{ id: userId, ...profileData }]);
          
          if (insertError) throw insertError;
        }
      }
    }
    
    closeUserModal();
    loadUsers();
    Swal.fire({
      icon: 'success',
      title: 'Success!',
      text: editingUserId ? 'User updated successfully!' : 'User added successfully!',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error',
      html: `Error: ${error.message}<br><br><small>Note: User creation requires Supabase Service Role Key for Admin API access.</small>`,
      confirmButtonColor: '#e74c3c'
    });
  }
});

// Edit user
window.editUser = async (id) => {
  try {
    editingUserId = id;
    
    // Get profile data
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", id)
      .single();
    
    if (profileError) throw profileError;
    
    // Try to get auth user data (will fail with anon key, that's OK)
    let authEmail = profile.email;
    try {
      const { data: authUser } = await supabase.auth.admin.getUserById(id);
      if (authUser && authUser.user) {
        authEmail = authUser.user.email || profile.email;
      }
    } catch (err) {
      // Admin API not available (using anon key) - use profile email
    }
    
    // Populate form
    userForm.email.value = authEmail || profile.email || "";
    userForm.full_name.value = profile.full_name || "";
    userForm.phone_number.value = profile.phone_number || "";
    userForm.avatar_url.value = profile.avatar_url || "";
    userForm.date_of_birth.value = profile.date_of_birth || "";
    userForm.gender.value = profile.gender || "";
    userForm.preferred_language.value = profile.preferred_language || "en";
    userForm.email_notifications.checked = profile.email_notifications !== false;
    userForm.sms_notifications.checked = profile.sms_notifications || false;
    
    document.getElementById("userPassword").required = false;
    document.getElementById("userModalTitle").textContent = "Edit User";
    userModal.style.display = "flex";
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error Loading User',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// Delete user
window.deleteUser = async (id) => {
  const result = await Swal.fire({
    title: 'Are you sure?',
    text: "You want to delete this user? This will also delete their profile and related data.",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#e74c3c',
    cancelButtonColor: '#95a5a6',
    confirmButtonText: 'Yes, delete it!',
    cancelButtonText: 'Cancel'
  });
  
  if (!result.isConfirmed) return;
  
  try {
    // Try admin API to delete auth user (this will cascade delete profile)
    try {
      const { error } = await supabase.auth.admin.deleteUser(id);
      if (!error) {
        loadUsers();
        Swal.fire({
          icon: 'success',
          title: 'Deleted!',
          text: 'User has been deleted successfully.',
          timer: 2000,
          showConfirmButton: false
        });
        return;
      }
    } catch (err) {
      console.log("Admin API not available, deleting profile only...");
    }
    
    // Fallback: delete from profiles table (auth user will remain)
    console.log('Deleting profile, ID:', id);
    const { error: profileError, data } = await supabase
      .from("profiles")
      .delete()
      .eq("id", id)
      .select();
    
    if (profileError) {
      console.error('Profile delete error:', profileError);
      throw profileError;
    }
    
    console.log('Profile deleted successfully:', data);
    await loadUsers();
    Swal.fire({
      icon: 'success',
      title: 'Deleted!',
      text: 'User profile has been deleted successfully. (Note: Auth user may still exist. Use Service Role Key for full deletion)',
      timer: 3000,
      showConfirmButton: false
    });
  } catch (error) {
    console.error('Error deleting user:', error);
    Swal.fire({
      icon: 'error',
      title: 'Error Deleting User',
      html: `Error: ${error.message}<br><br><small>For full user deletion (including auth user), you need to use Supabase Service Role Key instead of anon key.</small>`,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// ========== PRODUCT MANAGEMENT ==========

const productsContainer = document.getElementById("productsContainer");
const addProductBtn = document.getElementById("addProductBtn");
const productModal = document.getElementById("productModal");
const productForm = document.getElementById("productForm");
let editingProductId = null;

// Load products
async function loadProducts() {
  try {
    // Load products with brand information
    const { data: products, error } = await supabase
      .from("products")
      .select(`
        *,
        brands:brand_id (
          id,
          name
        )
      `);
    
    if (error) {
      // If join fails, try without join
      const { data: productsData, error: productsError } = await supabase
        .from("products")
        .select("*");
      
      if (productsError) {
        productsContainer.innerHTML = `<p class="error">Error loading products: ${productsError.message}</p>`;
        return;
      }
      
      displayProducts(productsData || []);
      return;
    }
    
    displayProducts(products || []);
    
    // Load brands for dropdown
    await loadBrandsForDropdown();
  } catch (error) {
    productsContainer.innerHTML = `<p class="error">Error loading products: ${error.message}</p>`;
  }
}

// Load brands for product dropdown
async function loadBrandsForDropdown() {
  try {
    const { data: brands, error } = await supabase
      .from("brands")
      .select("id, name")
      .eq("is_active", true)
      .order("name");
    
    if (!error && brands) {
      const brandSelect = document.getElementById("productBrandSelect");
      if (brandSelect) {
        brandSelect.innerHTML = '<option value="">No Brand (Optional)</option>';
        brands.forEach(brand => {
          const option = document.createElement("option");
          option.value = brand.id;
          option.textContent = brand.name;
          brandSelect.appendChild(option);
        });
      }
    }
  } catch (error) {
    console.error("Error loading brands for dropdown:", error);
  }
}

// Load brands for management modal
async function loadBrandsForManagement() {
  const brandsContainer = document.getElementById("brandListSection");
  if (!brandsContainer) return;
  
  brandsContainer.style.maxHeight = "60vh";
  brandsContainer.style.overflowY = "auto";
  
  try {
    const { data: brands, error } = await supabase
      .from("brands")
      .select("*")
      .order("name");
    
    if (error) {
      brandsContainer.innerHTML = `<p class="error">Error loading brands: ${error.message}</p>`;
      return;
    }
    
    if (!brands || brands.length === 0) {
      brandsContainer.innerHTML = `<p class="empty-state">No brands found. Click "Add Brand" to create one!</p>`;
      return;
    }
    
    brandsContainer.innerHTML = "";
    brands.forEach(brand => {
      const div = document.createElement("div");
      div.classList.add("card");
      div.style.marginBottom = "12px";
      
      const logo = brand.logo_url ? `<img src="${brand.logo_url}" alt="${brand.name}" style="width: 40px; height: 40px; object-fit: contain; border-radius: 4px; margin-right: 12px;" onerror="this.style.display='none'">` : '';
      const statusBadge = brand.is_active 
        ? '<span class="badge badge-success">Active</span>' 
        : '<span class="badge badge-danger">Inactive</span>';
      
      div.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div style="display: flex; align-items: center; flex: 1;">
            ${logo}
            <div>
              <h4 style="margin: 0;">${brand.name} ${statusBadge}</h4>
              ${brand.slug ? `<p style="margin: 4px 0; color: #7f8c8d; font-size: 12px;">Slug: ${brand.slug}</p>` : ''}
            </div>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn-edit" onclick="editBrand(${brand.id})">Edit</button>
            <button class="btn-delete" onclick="deleteBrand(${brand.id})">Delete</button>
          </div>
        </div>
      `;
      brandsContainer.appendChild(div);
    });
  } catch (error) {
    brandsContainer.innerHTML = `<p class="error">Error loading brands: ${error.message}</p>`;
  }
}

// Load sizes for management modal
async function loadSizesForManagement() {
  const sizesContainer = document.getElementById("sizeListSection");
  if (!sizesContainer) return;
  
  sizesContainer.style.maxHeight = "60vh";
  sizesContainer.style.overflowY = "auto";
  
  try {
    const { data: sizes, error } = await supabase
      .from("sizes")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("name");
    
    if (error) {
      sizesContainer.innerHTML = `<p class="error">Error loading sizes: ${error.message}</p>`;
      return;
    }
    
    if (!sizes || sizes.length === 0) {
      sizesContainer.innerHTML = `<p class="empty-state">No sizes found. Click "Add Size" to create one!</p>`;
      return;
    }
    
    sizesContainer.innerHTML = "";
    sizes.forEach(size => {
      const div = document.createElement("div");
      div.classList.add("card");
      div.style.marginBottom = "12px";
      
      const statusBadge = size.is_active 
        ? '<span class="badge badge-success">Active</span>' 
        : '<span class="badge badge-danger">Inactive</span>';
      const typeBadge = size.size_type === 'numeric' 
        ? '<span class="badge badge-info">Numeric</span>' 
        : '<span class="badge badge-info">Text</span>';
      
      div.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div>
            <h4 style="margin: 0;">${size.name}${size.display_name ? ` (${size.display_name})` : ''} ${statusBadge} ${typeBadge}</h4>
            <p style="margin: 4px 0; color: #7f8c8d; font-size: 12px;">Sort Order: ${size.sort_order || 0}</p>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn-edit" onclick="editSize(${size.id})">Edit</button>
            <button class="btn-delete" onclick="deleteSize(${size.id})">Delete</button>
          </div>
        </div>
      `;
      sizesContainer.appendChild(div);
    });
  } catch (error) {
    sizesContainer.innerHTML = `<p class="error">Error loading sizes: ${error.message}</p>`;
  }
}

// Load colors for management modal
async function loadColorsForManagement() {
  const colorsContainer = document.getElementById("colorListSection");
  if (!colorsContainer) return;
  
  colorsContainer.style.maxHeight = "60vh";
  colorsContainer.style.overflowY = "auto";
  
  try {
    const { data: colors, error } = await supabase
      .from("colors")
      .select("*")
      .order("name");
    
    if (error) {
      colorsContainer.innerHTML = `<p class="error">Error loading colors: ${error.message}</p>`;
      return;
    }
    
    if (!colors || colors.length === 0) {
      colorsContainer.innerHTML = `<p class="empty-state">No colors found. Click "Add Color" to create one!</p>`;
      return;
    }
    
    colorsContainer.innerHTML = "";
    colors.forEach(color => {
      const div = document.createElement("div");
      div.classList.add("card");
      div.style.marginBottom = "12px";
      
      const statusBadge = color.is_active 
        ? '<span class="badge badge-success">Active</span>' 
        : '<span class="badge badge-danger">Inactive</span>';
      
      const colorSwatch = color.hex_code 
        ? `<div style="width: 30px; height: 30px; background-color: ${color.hex_code}; border: 2px solid #ddd; border-radius: 4px; margin-right: 12px;"></div>`
        : '';
      
      div.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div style="display: flex; align-items: center; flex: 1;">
            ${colorSwatch}
            <div>
              <h4 style="margin: 0;">${color.name} ${statusBadge}</h4>
              ${color.hex_code ? `<p style="margin: 4px 0; color: #7f8c8d; font-size: 12px;">${color.hex_code}</p>` : ''}
            </div>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn-edit" onclick="editColor(${color.id})">Edit</button>
            <button class="btn-delete" onclick="deleteColor(${color.id})">Delete</button>
          </div>
        </div>
      `;
      colorsContainer.appendChild(div);
    });
  } catch (error) {
    colorsContainer.innerHTML = `<p class="error">Error loading colors: ${error.message}</p>`;
  }
}

function displayProducts(products) {
  if (!products || products.length === 0) {
    productsContainer.innerHTML = `<p class="empty-state">No products found. Add your first product!</p>`;
    return;
  }

  productsContainer.innerHTML = "";
  products.forEach(product => {
    const div = document.createElement("div");
    div.classList.add("card", "product-card");
    
    // Use preview as primary image, fallback to first photo, then image_url
    const displayImage = product.preview || 
                        (product.photos && product.photos.length > 0 && Array.isArray(product.photos) ? product.photos[0] : null) ||
                        (product.photos && typeof product.photos === 'string' ? product.photos.split(',')[0] : null) ||
                        product.image_url || 
                        "https://via.placeholder.com/300x200?text=No+Image";
    
    const originalPrice = parseFloat(product.price || 0);
    const discountPercent = parseFloat(product.discount_percent || 0);
    const finalPrice = parseFloat(product.final_price || originalPrice);
    const stock = parseInt(product.stock || 0);
    const views = parseInt(product.views || 0);
    const purchases = parseInt(product.purchases || 0);
    const strikeRate = parseFloat(product.strike_rate || 0);
    
    // Handle size array (can be array of strings or comma-separated string)
    let sizes = "N/A";
    if (product.size) {
      if (Array.isArray(product.size)) {
        sizes = product.size.join(", ");
      } else if (typeof product.size === 'string') {
        sizes = product.size;
      }
    }
    
    // Handle photos count
    let photosCount = 0;
    if (product.photos) {
      if (Array.isArray(product.photos)) {
        photosCount = product.photos.length;
      } else if (typeof product.photos === 'string') {
        photosCount = product.photos.split(',').filter(p => p.trim()).length;
      }
    }
    
    // Badges (check if columns exist)
    const badges = [];
    if (product.hot_sale !== undefined && product.hot_sale) badges.push('<span class="badge badge-hot">🔥 Hot Sale</span>');
    if (product.new_arrival !== undefined && product.new_arrival) badges.push('<span class="badge badge-new">✨ New Arrival</span>');
    if (product.best_seller !== undefined && product.best_seller) badges.push('<span class="badge badge-best">⭐ Best Seller</span>');
    
    // Stock status
    const stockStatus = stock > 0 
      ? `<span style="color: #27ae60; font-weight: 600;">In Stock (${stock})</span>`
      : `<span style="color: #e74c3c; font-weight: 600;">Out of Stock</span>`;
    
    div.innerHTML = `
      <div class="card-image">
        <img src="${displayImage}" alt="${product.name}" onerror="this.src='https://via.placeholder.com/300x200?text=No+Image'">
        ${badges.length > 0 ? `<div class="product-badges">${badges.join('')}</div>` : ''}
        ${discountPercent > 0 ? `<div class="discount-badge">-${discountPercent}%</div>` : ''}
      </div>
      <div class="card-header">
        <h3>${product.name}</h3>
      </div>
      <div class="card-body">
        <div class="price-section">
          ${discountPercent > 0 ? `
            <p style="margin: 4px 0;">
              <span style="text-decoration: line-through; color: #95a5a6; font-size: 14px;">Rs ${originalPrice.toFixed(2)}</span>
              <span style="color: #e74c3c; font-weight: 600; font-size: 18px; margin-left: 8px;">Rs ${finalPrice.toFixed(2)}</span>
            </p>
          ` : `
            <p style="margin: 4px 0; font-size: 18px; font-weight: 600; color: #2c3e50;">Rs ${originalPrice.toFixed(2)}</p>
          `}
        </div>
        <p><strong>Brand:</strong> ${product.brands?.name || product.brand || "N/A"}</p>
        <p><strong>Stock:</strong> ${stockStatus}</p>
        ${sizes !== "N/A" ? `<p><strong>Sizes:</strong> ${sizes}</p>` : ''}
        ${product.description ? `<p class="description"><strong>Description:</strong> ${product.description}</p>` : ''}
        ${photosCount > 1 ? `<p class="photo-count">📷 ${photosCount} photos available</p>` : ''}
        ${product.isaccessory !== undefined ? `<p><strong>Type:</strong> ${product.isaccessory ? 'Accessory' : 'Product'}</p>` : ''}
        
        <div class="product-analytics">
          <p style="margin: 8px 0; font-size: 12px; color: #7f8c8d;">
            <strong>📊 Analytics:</strong> ${views} views, ${purchases} purchases
            ${strikeRate > 0 ? ` | Strike Rate: ${strikeRate.toFixed(2)}%` : ''}
          </p>
        </div>
      </div>
      <div class="card-actions">
        <button class="btn-edit" onclick="editProduct('${product.id}')">Edit</button>
        <button class="btn-delete" onclick="deleteProduct('${product.id}')">Delete</button>
      </div>
    `;
    productsContainer.appendChild(div);
  });
}

// Product tab switching
window.switchProductTab = (tab) => {
  const basicTab = document.getElementById("productBasicTab");
  const variantsTab = document.getElementById("productVariantsTab");
  const productForm = document.getElementById("productForm");
  const variantsSection = document.getElementById("productVariantsSection");
  
  if (tab === 'basic') {
    basicTab.classList.add("active");
    basicTab.style.background = "#3498db";
    basicTab.style.color = "white";
    variantsTab.classList.remove("active");
    variantsTab.style.background = "#95a5a6";
    variantsTab.style.color = "white";
    productForm.style.display = "block";
    variantsSection.style.display = "none";
  } else if (tab === 'variants') {
    variantsTab.classList.add("active");
    variantsTab.style.background = "#3498db";
    variantsTab.style.color = "white";
    basicTab.classList.remove("active");
    basicTab.style.background = "#95a5a6";
    basicTab.style.color = "white";
    productForm.style.display = "none";
    variantsSection.style.display = "block";
    
    // Load variants for current product
    if (editingProductId) {
      loadProductVariants(editingProductId);
    }
  }
};

// Open product modal
addProductBtn.addEventListener("click", async () => {
  editingProductId = null;
  productForm.reset();
  document.getElementById("productModalTitle").textContent = "Add Product";
  await loadBrandsForDropdown();
  switchProductTab('basic');
  productModal.style.display = "flex";
});

// Close product modal
window.closeProductModal = () => {
  productModal.style.display = "none";
  editingProductId = null;
  productForm.reset();
};

document.querySelectorAll("#productModal .close").forEach(btn => {
  btn.onclick = closeProductModal;
});

// Add/Edit product
productForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const formData = new FormData(productForm);
  
  // Build product data object
  const productData = {
    name: formData.get("name"),
    brand_id: formData.get("brand_id") ? parseInt(formData.get("brand_id")) : null,
    description: formData.get("description") || null,
    price: Number(formData.get("price")),
    discount_percent: Number(formData.get("discount_percent")) || 0,
    stock: parseInt(formData.get("stock")) || 0,
    preview: formData.get("preview") ? formData.get("preview").trim() : null,
    photos: formData.get("photos") ? formData.get("photos").split(",").map(url => url.trim()).filter(url => url) : [],
    image_url: formData.get("image_url") ? formData.get("image_url").trim() : null,
    size: formData.get("size") ? formData.get("size").split(",").map(s => s.trim()).filter(s => s) : [],
    isaccessory: formData.get("isaccessory") ? true : false
  };
  
  // Add badge fields if they exist in the form
  if (formData.get("hot_sale")) {
    productData.hot_sale = true;
  } else {
    productData.hot_sale = false;
  }
  if (formData.get("new_arrival")) {
    productData.new_arrival = true;
  } else {
    productData.new_arrival = false;
  }
  if (formData.get("best_seller")) {
    productData.best_seller = true;
  } else {
    productData.best_seller = false;
  }

  try {
    if (editingProductId) {
      // Update existing product
      console.log('Updating product:', editingProductId, productData);
      
      // First try with all fields including badges
      let { error: updateError } = await supabase
        .from("products")
        .update(productData)
        .eq("id", editingProductId);
      
      if (updateError) {
        // If error is about missing columns, try without badge fields
        if (updateError.message.includes("column") && updateError.message.includes("does not exist") || 
            updateError.message.includes("has no field")) {
          console.log('Column issue detected, retrying without problematic fields...');
          const safeProductData = { ...productData };
          delete safeProductData.hot_sale;
          delete safeProductData.new_arrival;
          delete safeProductData.best_seller;
          
          const { error: retryError } = await supabase
            .from("products")
            .update(safeProductData)
            .eq("id", editingProductId);
          
          if (retryError) {
            // If still error about updated_at trigger, try to work around it
            if (retryError.message.includes("updated_at") || retryError.message.includes("has no field")) {
              console.log('Trigger issue detected. Product may need updated_at column.');
              Swal.fire({
                icon: 'error',
                title: 'Database Schema Issue',
                html: `Error: ${retryError.message}<br><br><small>Your products table has a trigger that requires an 'updated_at' column.<br><br>Run the SQL script <code>fix_products_updated_at.sql</code> in Supabase SQL Editor to fix this.</small>`,
                confirmButtonColor: '#e74c3c'
              });
              throw retryError;
            }
            console.error('Update error:', retryError);
            throw retryError;
          }
        } else {
          // Check if it's the updated_at trigger error
          if (updateError.message.includes("updated_at") || updateError.message.includes("has no field")) {
            console.log('Trigger issue detected. Product may need updated_at column.');
            Swal.fire({
              icon: 'error',
              title: 'Database Schema Issue',
              html: `Error: ${updateError.message}<br><br><small>Your products table has a trigger that requires an 'updated_at' column.<br><br>Run the SQL script <code>fix_products_updated_at.sql</code> in Supabase SQL Editor to fix this.</small>`,
              confirmButtonColor: '#e74c3c'
            });
            throw updateError;
          }
          console.error('Update error:', updateError);
          throw updateError;
        }
      }
    } else {
      // Insert new product
      console.log('Inserting new product:', productData);
      
      let { error: insertError } = await supabase
        .from("products")
        .insert([productData]);
      
      if (insertError) {
        // If error is about missing columns, try without badge fields
        if (insertError.message.includes("column") && insertError.message.includes("does not exist")) {
          console.log('Badge columns not found, retrying without badges...');
          const safeProductData = { ...productData };
          delete safeProductData.hot_sale;
          delete safeProductData.new_arrival;
          delete safeProductData.best_seller;
          
          const { error: retryError } = await supabase
            .from("products")
            .insert([safeProductData]);
          
          if (retryError) {
            console.error('Insert error:', retryError);
            throw retryError;
          }
        } else {
          console.error('Insert error:', insertError);
          throw insertError;
        }
      }
    }
    
    closeProductModal();
    await loadProducts();
    Swal.fire({
      icon: 'success',
      title: 'Success!',
      text: editingProductId ? 'Product updated successfully!' : 'Product added successfully!',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    console.error('Product save error:', error);
    Swal.fire({
      icon: 'error',
      title: 'Error',
      html: `Error: ${error.message}<br><br><small>Check browser console for details.</small>`,
      confirmButtonColor: '#e74c3c'
    });
  }
});

// Edit product
window.editProduct = async (id) => {
  try {
    console.log('Loading product for edit, ID:', id, 'Type:', typeof id);
    
    // Try to convert ID to integer if it's a number string
    const productId = isNaN(id) ? id : parseInt(id);
    
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("id", productId)
      .single();
    
    if (error) {
      console.error('Error loading product:', error);
      throw error;
    }
    
    if (!data) {
      throw new Error('Product not found');
    }
    
    console.log('Product data loaded:', data);
    editingProductId = productId;
    document.getElementById("productModalTitle").textContent = "Edit Product";

    // Reset form first
    productForm.reset();
    
    // Populate form fields
    productForm.name.value = data.name || "";
    
    // Load brands for dropdown and set selected value
    await loadBrandsForDropdown();
    if (productForm.brand_id) {
      productForm.brand_id.value = data.brand_id || "";
    }
    
    productForm.price.value = data.price || "";
    productForm.discount_percent.value = data.discount_percent || 0;
    productForm.description.value = data.description || "";
    productForm.preview.value = data.preview || "";
    
    // Handle photos array
    if (data.photos) {
      if (Array.isArray(data.photos)) {
        productForm.photos.value = data.photos.join(", ");
      } else if (typeof data.photos === 'string') {
        productForm.photos.value = data.photos;
      } else {
        productForm.photos.value = "";
      }
    } else {
      productForm.photos.value = "";
    }
    
    productForm.image_url.value = data.image_url || "";
    productForm.stock.value = data.stock || 0;
    
    // Handle size array
    if (data.size) {
      if (Array.isArray(data.size)) {
        productForm.size.value = data.size.join(", ");
      } else if (typeof data.size === 'string') {
        productForm.size.value = data.size;
      } else {
        productForm.size.value = "";
      }
    } else {
      productForm.size.value = "";
    }
    
    productForm.isaccessory.checked = data.isaccessory || false;
    
    // Set badge checkboxes
    if (productForm.hot_sale) {
      productForm.hot_sale.checked = data.hot_sale || false;
    }
    if (productForm.new_arrival) {
      productForm.new_arrival.checked = data.new_arrival || false;
    }
    if (productForm.best_seller) {
      productForm.best_seller.checked = data.best_seller || false;
    }

    // Update analytics display
    const analyticsDiv = document.getElementById("productAnalytics");
    if (analyticsDiv) {
      const views = data.views || 0;
      const purchases = data.purchases || 0;
      const strikeRate = parseFloat(data.strike_rate || 0);
      const finalPrice = parseFloat(data.final_price || data.price || 0);
      analyticsDiv.innerHTML = `
        <p><strong>Views:</strong> ${views} | <strong>Purchases:</strong> ${purchases} | <strong>Strike Rate:</strong> ${strikeRate.toFixed(2)}%</p>
        <p><strong>Final Price:</strong> Rs ${finalPrice.toFixed(2)} (Auto-calculated)</p>
      `;
    }

    // Switch to basic tab and show modal
    switchProductTab('basic');
    
    // Load variants for variants tab
    await loadProductVariants(productId);
    
    productModal.style.display = "flex";
    console.log('Product form populated, modal opened');
  } catch (error) {
    console.error('Error in editProduct:', error);
    Swal.fire({
      icon: 'error',
      title: 'Error Loading Product',
      html: `Error: ${error.message}<br><br><small>Check browser console for details.</small>`,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// Delete product
window.deleteProduct = async (id) => {
  const result = await Swal.fire({
    title: 'Are you sure?',
    text: "You want to delete this product? This will also delete all associated variants.",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#e74c3c',
    cancelButtonColor: '#95a5a6',
    confirmButtonText: 'Yes, delete it!',
    cancelButtonText: 'Cancel'
  });
  
  if (!result.isConfirmed) return;
  
  try {
    // Convert ID to proper type
    const productId = isNaN(id) ? id : parseInt(id);
    console.log('Deleting product, ID:', productId);
    
    const { error, data } = await supabase
      .from("products")
      .delete()
      .eq("id", productId)
      .select();
    
    if (error) {
      console.error('Delete error:', error);
      throw error;
    }
    
    console.log('Product deleted successfully:', data);
    await loadProducts();
    Swal.fire({
      icon: 'success',
      title: 'Deleted!',
      text: 'Product has been deleted successfully.',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    console.error('Error deleting product:', error);
    Swal.fire({
      icon: 'error',
      title: 'Error Deleting Product',
      html: `Error: ${error.message}<br><br><small>This might be due to Row Level Security (RLS) policies. Make sure you have delete permissions for the products table.</small>`,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// ========== ORDERS MANAGEMENT ==========

const ordersContainer = document.getElementById("ordersContainer");
const addOrderBtn = document.getElementById("addOrderBtn");
const orderFilter = document.getElementById("orderFilter");
const orderModal = document.getElementById("orderModal");
const orderForm = document.getElementById("orderForm");
const orderViewModal = document.getElementById("orderViewModal");
let editingOrderId = null;
let orderItems = [];
let allOrders = []; // Store all orders for filtering

// Load orders with related data - Optimized for fast loading
async function loadOrders() {
  try {
    // Show loading state
    ordersContainer.innerHTML = `<div style="text-align: center; padding: 40px;"><p>Loading orders...</p></div>`;
    
    // OPTIMIZATION: Load only orders first (no nested queries - much faster!)
    const { data: orders, error: ordersError } = await supabase
      .from("orders")
      .select("id, user_id, total_items, subtotal, delivery_charges, total_amount, payment_method, order_status, estimated_delivery, created_at")
      .order("created_at", { ascending: false })
      .limit(100); // Limit to 100 most recent orders for instant loading
    
    if (ordersError) throw ordersError;
    
    if (!orders || orders.length === 0) {
      ordersContainer.innerHTML = `<p class="empty-state">No orders found. Add your first order!</p>`;
      return;
    }

    // Get unique user IDs and order IDs for batch loading
    const userIds = [...new Set(orders.map(o => o.user_id).filter(id => id !== null && id !== undefined))];
    const orderIds = orders.map(o => o.id);
    
    // OPTIMIZATION: Load all related data in parallel (much faster than nested queries)
    const [profilesResult, deliveriesResult] = await Promise.all([
      userIds.length > 0 ? supabase.from("profiles").select("id, email, full_name, phone_number").in("id", userIds) : Promise.resolve({ data: [] }),
      supabase.from("delivery_details").select("order_id, full_name, phone_number, email, city, province").in("order_id", orderIds)
    ]);
    
    // Create lookup maps for fast access
    const userProfiles = {};
    if (profilesResult.data) {
      profilesResult.data.forEach(profile => {
        userProfiles[profile.id] = profile;
      });
    }
    
    const deliveryMap = {};
    if (deliveriesResult.data) {
      deliveriesResult.data.forEach(delivery => {
        deliveryMap[delivery.order_id] = delivery;
      });
    }

    // Process orders - items loaded on demand when viewing details
    const ordersWithDetails = orders.map(order => {
      return {
        ...order,
        items: [], // Items loaded only when viewing order details (lazy loading)
        delivery: deliveryMap[order.id] || null,
        user: order.user_id ? userProfiles[order.user_id] || null : null
      };
    });
    
    allOrders = ordersWithDetails; // Store for filtering
    filterOrders();
  } catch (error) {
    console.error("Error loading orders:", error);
    ordersContainer.innerHTML = `<p class="error">Error loading orders: ${error.message}</p>`;
  }
}

// Filter orders based on selection
function filterOrders() {
  if (!allOrders || allOrders.length === 0) {
    ordersContainer.innerHTML = `<p class="empty-state">No orders found.</p>`;
    return;
  }
  
  const filterValue = orderFilter ? orderFilter.value : "all";
  let filteredOrders = allOrders;
  
  if (filterValue === "user") {
    filteredOrders = allOrders.filter(order => order.user_id !== null && order.user_id !== undefined);
  } else if (filterValue === "guest") {
    filteredOrders = allOrders.filter(order => !order.user_id || order.user_id === null);
  }
  
  displayOrders(filteredOrders);
}

// Add filter event listener
if (orderFilter) {
  orderFilter.addEventListener("change", () => {
    filterOrders();
  });
}

function displayOrders(orders) {
  ordersContainer.innerHTML = "";
  
  orders.forEach(order => {
    const div = document.createElement("div");
    div.classList.add("card", "order-card");
    
    const createdDate = order.created_at 
      ? new Date(order.created_at).toLocaleString() 
      : "N/A";
    
    const statusColors = {
      pending: '#f39c12',
      confirmed: '#3498db',
      processing: '#9b59b6',
      shipped: '#1abc9c',
      delivered: '#27ae60',
      cancelled: '#e74c3c'
    };
    
    const statusColor = statusColors[order.order_status] || '#95a5a6';
    const delivery = order.delivery || {};
    
    div.innerHTML = `
      <div class="card-header">
        <h3>Order #${order.id.substring(0, 8)}</h3>
        <span class="badge" style="background: ${statusColor}; color: white; text-transform: capitalize;">
          ${order.order_status || 'pending'}
        </span>
      </div>
      <div class="card-body">
        <div class="order-summary">
          <p><strong>💰 Total Amount:</strong> Rs ${parseFloat(order.total_amount || 0).toFixed(2)}</p>
          <p><strong>📦 Items:</strong> ${order.total_items || 0}</p>
          <p><strong>💳 Payment:</strong> ${order.payment_method || "N/A"}</p>
          <p><strong>🚚 Delivery:</strong> ${order.estimated_delivery || "N/A"}</p>
        </div>
        ${order.user ? `
          <div class="user-preview" style="background: #e3f2fd; padding: 12px; border-radius: 6px; margin: 12px 0;">
            <p><strong>👤 User Account:</strong> ${order.user.full_name || order.user.email || "N/A"}</p>
            <p><strong>📧 Email:</strong> ${order.user.email || "N/A"}</p>
            ${order.user.phone_number ? `<p><strong>📞 Phone:</strong> ${order.user.phone_number}</p>` : ''}
          </div>
        ` : '<p style="color: #95a5a6; font-size: 12px; margin: 8px 0;">Guest Checkout</p>'}
        ${delivery.full_name ? `
          <div class="delivery-preview">
            <p><strong>👤 Delivery To:</strong> ${delivery.full_name}</p>
            <p><strong>📞 Phone:</strong> ${delivery.phone_number || "N/A"}</p>
            <p><strong>📍 Location:</strong> ${delivery.city || "N/A"}, ${delivery.province || "N/A"}</p>
          </div>
        ` : ''}
        ${order.items && order.items.length > 0 ? `
          <div class="items-preview">
            <p><strong>Items:</strong> ${order.items.length} product(s)</p>
          </div>
        ` : ''}
        <p class="order-date"><strong>📅 Created:</strong> ${createdDate}</p>
      </div>
      <div class="card-actions">
        <button class="btn-view" onclick="viewOrder('${order.id}')">View Details</button>
        <button class="btn-edit" onclick="editOrder('${order.id}')">Edit</button>
        <button class="btn-delete" onclick="deleteOrder('${order.id}')">Delete</button>
      </div>
    `;
    ordersContainer.appendChild(div);
  });
}

// Open order modal
addOrderBtn.addEventListener("click", async () => {
  editingOrderId = null;
  orderItems = [];
  orderForm.reset();
  document.getElementById("orderModalTitle").textContent = "Add Order";
  document.getElementById("orderItemsList").innerHTML = "";
  
  // Load users for dropdown
  try {
    const { data: profiles } = await supabase.from("profiles").select("id, email, full_name").order("full_name");
    const userSelect = document.getElementById("orderUserSelect");
    if (userSelect) {
      userSelect.innerHTML = '<option value="">Guest Checkout (No User)</option>';
      if (profiles) {
        profiles.forEach(profile => {
          const option = document.createElement("option");
          option.value = profile.id;
          option.textContent = `${profile.full_name || profile.email} (${profile.email})`;
          userSelect.appendChild(option);
        });
      }
    }
  } catch (err) {
    console.log("Could not load users for order form");
  }
  
  orderModal.style.display = "flex";
});

// Close order modal
window.closeOrderModal = () => {
  orderModal.style.display = "none";
  editingOrderId = null;
  orderItems = [];
  orderForm.reset();
  document.getElementById("orderItemsList").innerHTML = "";
};

document.querySelectorAll("#orderModal .close").forEach(btn => {
  btn.onclick = closeOrderModal;
});

// Add order item
window.addOrderItem = async () => {
  const itemId = Date.now();
  orderItems.push({ 
    id: itemId, 
    product_id: null, 
    product_name: "", 
    product_price: 0, 
    quantity: 1,
    size_id: null,
    color_id: null,
    size_name: "",
    color_name: ""
  });
  await renderOrderItems();
};

// Remove order item
window.removeOrderItem = (itemId) => {
  orderItems = orderItems.filter(item => item.id !== itemId);
  renderOrderItems();
};

// Update order item variant
window.updateOrderItemVariant = (index, type, value, text) => {
  if (type === 'size') {
    orderItems[index].size_id = value ? parseInt(value) : null;
    // Extract size name (remove display name part if exists, e.g., "XL (Extra Large)" -> "XL")
    if (value && text && text !== 'No Size') {
      const sizeName = text.split(' (')[0].trim();
      orderItems[index].size_name = sizeName;
    } else {
      orderItems[index].size_name = '';
    }
  } else if (type === 'color') {
    orderItems[index].color_id = value ? parseInt(value) : null;
    if (value && text && text !== 'No Color') {
      orderItems[index].color_name = text.trim();
    } else {
      orderItems[index].color_name = '';
    }
  }
  console.log('Updated variant:', orderItems[index]); // Debug log
};

// Render order items
async function renderOrderItems() {
  const container = document.getElementById("orderItemsList");
  container.innerHTML = "";
  
  // Load sizes and colors for dropdowns
  const [sizesResult, colorsResult] = await Promise.all([
    supabase.from("sizes").select("id, name, display_name").eq("is_active", true).order("sort_order"),
    supabase.from("colors").select("id, name").eq("is_active", true).order("name")
  ]);
  
  const sizes = sizesResult.data || [];
  const colors = colorsResult.data || [];
  
  orderItems.forEach((item, index) => {
    const itemDiv = document.createElement("div");
    itemDiv.classList.add("order-item-row");
    itemDiv.style.marginBottom = "16px";
    itemDiv.style.padding = "16px";
    itemDiv.style.border = "1px solid #e0e6ed";
    itemDiv.style.borderRadius = "8px";
    
    // Ensure variant names are set if IDs exist but names don't (for editing existing orders)
    if (item.size_id && (!item.size_name || item.size_name.trim() === '')) {
      const selectedSize = sizes.find(s => s.id === item.size_id);
      if (selectedSize) {
        item.size_name = selectedSize.name;
      }
    }
    if (item.color_id && (!item.color_name || item.color_name.trim() === '')) {
      const selectedColor = colors.find(c => c.id === item.color_id);
      if (selectedColor) {
        item.color_name = selectedColor.name;
      }
    }
    
    // Build size dropdown
    let sizeOptions = '<option value="">No Size</option>';
    sizes.forEach(size => {
      const selected = (item.size_id && item.size_id === size.id) ? 'selected' : '';
      sizeOptions += `<option value="${size.id}" ${selected}>${size.name}${size.display_name ? ` (${size.display_name})` : ''}</option>`;
    });
    
    // Build color dropdown
    let colorOptions = '<option value="">No Color</option>';
    colors.forEach(color => {
      const selected = (item.color_id && item.color_id === color.id) ? 'selected' : '';
      colorOptions += `<option value="${color.id}" ${selected}>${color.name}</option>`;
    });
    
    itemDiv.innerHTML = `
      <div style="margin-bottom: 12px;">
        <input type="text" placeholder="Product Name" value="${item.product_name || ''}" 
               onchange="orderItems[${index}].product_name = this.value" 
               style="width: 100%; margin-bottom: 8px;" required />
        <div class="form-row" style="margin-bottom: 8px;">
          <input type="number" placeholder="Price (Rs)" step="0.01" value="${item.product_price || 0}" 
                 onchange="orderItems[${index}].product_price = parseFloat(this.value)" 
                 style="flex: 1;" required />
          <input type="number" placeholder="Quantity" value="${item.quantity || 1}" min="1" 
                 onchange="orderItems[${index}].quantity = parseInt(this.value)" 
                 style="flex: 1;" required />
        </div>
        <div class="form-row" style="margin-bottom: 8px;">
          <select onchange="updateOrderItemVariant(${index}, 'size', this.value, this.options[this.selectedIndex].text)" 
                  style="flex: 1;" ${item.size_id ? `value="${item.size_id}"` : ''}>
            ${sizeOptions}
          </select>
          <select onchange="updateOrderItemVariant(${index}, 'color', this.value, this.options[this.selectedIndex].text)" 
                  style="flex: 1;" ${item.color_id ? `value="${item.color_id}"` : ''}>
            ${colorOptions}
          </select>
        </div>
        <button type="button" class="btn-delete" onclick="removeOrderItem(${item.id})" style="width: 100%;">Remove Item</button>
      </div>
    `;
    container.appendChild(itemDiv);
  });
  
  if (orderItems.length === 0) {
    container.innerHTML = '<p style="color: #95a5a6; font-style: italic;">No items added. Click "Add Item" to add products.</p>';
  }
}

// Add/Edit order
orderForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  
  if (orderItems.length === 0) {
    Swal.fire({
      icon: 'warning',
      title: 'No Items',
      text: 'Please add at least one item to the order.',
      confirmButtonColor: '#f39c12'
    });
    return;
  }
  
  const formData = new FormData(orderForm);
  const orderData = {
    total_items: parseInt(formData.get("total_items")),
    subtotal: parseFloat(formData.get("subtotal")),
    delivery_charges: parseFloat(formData.get("delivery_charges")),
    total_amount: parseFloat(formData.get("total_amount")),
    payment_method: formData.get("payment_method"),
    order_status: formData.get("order_status"),
    estimated_delivery: formData.get("estimated_delivery") || "3 to 5 business days"
  };
  
  // Add user_id if selected
  const formUserId = formData.get("user_id");
  if (formUserId && formUserId.trim() !== "") {
    orderData.user_id = formUserId;
  }
  
  const deliveryData = {
    full_name: formData.get("full_name"),
    phone_number: formData.get("phone_number"),
    email: formData.get("email") || null,
    delivery_address: formData.get("delivery_address"),
    city: formData.get("city"),
    postal_code: formData.get("postal_code") || null,
    province: formData.get("province")
  };

  try {
    let orderId;
    
    if (editingOrderId) {
      // Update order
      const { error: orderError } = await supabase
        .from("orders")
        .update(orderData)
        .eq("id", editingOrderId);
      if (orderError) throw orderError;
      orderId = editingOrderId;
      
      // Update delivery details
      const { error: deliveryError } = await supabase
        .from("delivery_details")
        .update(deliveryData)
        .eq("order_id", orderId);
      if (deliveryError) throw deliveryError;
      
      // Delete old order items and insert new ones
      await supabase.from("order_items").delete().eq("order_id", orderId);
    } else {
      // Create new order
      const { data: newOrder, error: orderError } = await supabase
        .from("orders")
        .insert([orderData])
        .select()
        .single();
      if (orderError) throw orderError;
      orderId = newOrder.id;
      
      // Create delivery details
      const { error: deliveryError } = await supabase
        .from("delivery_details")
        .insert([{ ...deliveryData, order_id: orderId }]);
      if (deliveryError) throw deliveryError;
    }
    
    // Insert order items with variant information
    const itemsToInsert = orderItems.map(item => ({
      order_id: orderId,
      product_id: item.product_id,
      product_name: item.product_name,
      product_price: parseFloat(item.product_price),
      quantity: parseInt(item.quantity),
      size_id: item.size_id || null,
      color_id: item.color_id || null,
      size_name: item.size_name || null,
      color_name: item.color_name || null
    }));
    
    const { error: itemsError } = await supabase
      .from("order_items")
      .insert(itemsToInsert);
    if (itemsError) throw itemsError;
    
    closeOrderModal();
    loadOrders();
    Swal.fire({
      icon: 'success',
      title: 'Success!',
      text: editingOrderId ? 'Order updated successfully!' : 'Order created successfully!',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
});

// View order details (read-only) - Optimized to load only when needed
window.viewOrder = async (id) => {
  try {
    // Show loading in modal
    document.getElementById("orderViewContent").innerHTML = `<div style="text-align: center; padding: 40px;"><p>Loading order details...</p></div>`;
    orderViewModal.style.display = "flex";
    
    // Try to use the SQL function first, if available (fastest option)
    try {
      const { data: orderData, error: funcError } = await supabase
        .rpc('get_order_details', { p_order_id: id });
      
      if (!funcError && orderData && orderData.length > 0) {
        displayOrderDetails(orderData[0]);
        return;
      }
    } catch (err) {
      console.log("Function not available, using direct query...");
    }
    
    // Fallback: Load order data in parallel queries (faster than nested select)
    const [orderResult, itemsResult, deliveryResult] = await Promise.all([
      supabase.from("orders").select("*").eq("id", id).single(),
      supabase.from("order_items").select("*").eq("order_id", id),
      supabase.from("delivery_details").select("*").eq("order_id", id).single()
    ]);
    
    if (orderResult.error) throw orderResult.error;
    
    const order = orderResult.data;
    const items = itemsResult.data || [];
    const delivery = deliveryResult.data || {};
    
    // Load user profile separately if user_id exists
    let user = null;
    if (order.user_id) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("id, email, full_name, phone_number, avatar_url")
        .eq("id", order.user_id)
        .single();
      user = profile || null;
    }
    
    // Format order data to match function output
    const formattedOrder = {
      order_id: order.id,
      user_id: order.user_id,
      total_items: order.total_items,
      subtotal: order.subtotal,
      delivery_charges: order.delivery_charges,
      total_amount: order.total_amount,
      payment_method: order.payment_method,
      order_status: order.order_status,
      estimated_delivery: order.estimated_delivery,
      order_date: order.created_at,
      full_name: delivery.full_name,
      phone_number: delivery.phone_number,
      email: delivery.email,
      delivery_address: delivery.delivery_address,
      city: delivery.city,
      province: delivery.province,
      postal_code: delivery.postal_code,
      order_items: items,
      user: user
    };
    
    displayOrderDetails(formattedOrder);
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error Loading Order',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
    orderViewModal.style.display = "none";
  }
};

// Display order details in modal
function displayOrderDetails(order) {
  const statusColors = {
    pending: '#f39c12',
    confirmed: '#3498db',
    processing: '#9b59b6',
    shipped: '#1abc9c',
    delivered: '#27ae60',
    cancelled: '#e74c3c'
  };
  
  const statusColor = statusColors[order.order_status] || '#95a5a6';
  const createdDate = order.order_date || order.created_at
    ? new Date(order.order_date || order.created_at).toLocaleString() 
    : "N/A";
  
  // Handle order_items - can be JSON array or regular array
  let items = [];
  if (order.order_items) {
    if (typeof order.order_items === 'string') {
      try {
        items = JSON.parse(order.order_items);
      } catch (e) {
        items = [];
      }
    } else if (Array.isArray(order.order_items)) {
      items = order.order_items;
    }
  }
  
  let content = `
    <div class="order-view">
      <div class="order-view-section">
        <h3>Order Information</h3>
        <div class="order-info-grid">
          <p><strong>Order ID:</strong> ${order.order_id || order.id}</p>
          <p><strong>Status:</strong> <span style="color: ${statusColor}; font-weight: bold; text-transform: capitalize;">${order.order_status}</span></p>
          <p><strong>Total Items:</strong> ${order.total_items}</p>
          <p><strong>Subtotal:</strong> Rs ${parseFloat(order.subtotal || 0).toFixed(2)}</p>
          <p><strong>Delivery Charges:</strong> Rs ${parseFloat(order.delivery_charges || 0).toFixed(2)}</p>
          <p><strong>Total Amount:</strong> Rs ${parseFloat(order.total_amount || 0).toFixed(2)}</p>
          <p><strong>Payment Method:</strong> ${order.payment_method || "N/A"}</p>
          <p><strong>Estimated Delivery:</strong> ${order.estimated_delivery || "N/A"}</p>
          <p><strong>Created:</strong> ${createdDate}</p>
        </div>
      </div>
      
      ${order.user ? `
        <div class="order-view-section" style="background: #e3f2fd;">
          <h3>User Account</h3>
          <div class="order-info-grid">
            <p><strong>Name:</strong> ${order.user.full_name || "N/A"}</p>
            <p><strong>Email:</strong> ${order.user.email || "N/A"}</p>
            ${order.user.phone_number ? `<p><strong>Phone:</strong> ${order.user.phone_number}</p>` : ''}
            <p><strong>User ID:</strong> ${order.user_id || "N/A"}</p>
          </div>
        </div>
      ` : `
        <div class="order-view-section" style="background: #fff3cd;">
          <h3>Guest Checkout</h3>
          <p style="color: #856404;">This order was placed without a user account.</p>
        </div>
      `}
      
      <div class="order-view-section">
        <h3>Delivery Information</h3>
        <div class="order-info-grid">
          <p><strong>Full Name:</strong> ${order.full_name || "N/A"}</p>
          <p><strong>Phone:</strong> ${order.phone_number || "N/A"}</p>
          <p><strong>Email:</strong> ${order.email || "N/A"}</p>
          <p><strong>Address:</strong> ${order.delivery_address || "N/A"}</p>
          <p><strong>City:</strong> ${order.city || "N/A"}</p>
          <p><strong>Province:</strong> ${order.province || "N/A"}</p>
          ${order.postal_code ? `<p><strong>Postal Code:</strong> ${order.postal_code}</p>` : ''}
        </div>
      </div>
      
      <div class="order-view-section">
        <h3>Order Items (${items.length})</h3>
        ${items.length > 0 ? `
          <table class="order-items-table">
            <thead>
              <tr>
                <th>Product Name</th>
                <th>Variant</th>
                <th>Price</th>
                <th>Quantity</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              ${items.map(item => {
                const itemTotal = (parseFloat(item.product_price || 0) * parseInt(item.quantity || 0)).toFixed(2);
                const variantInfo = [];
                // Check both name and ID fields for backward compatibility
                if (item.size_name && item.size_name.trim() !== '') {
                  variantInfo.push(`Size: ${item.size_name}`);
                } else if (item.size_id) {
                  variantInfo.push(`Size ID: ${item.size_id}`);
                }
                if (item.color_name && item.color_name.trim() !== '') {
                  variantInfo.push(`Color: ${item.color_name}`);
                } else if (item.color_id) {
                  variantInfo.push(`Color ID: ${item.color_id}`);
                }
                const variantText = variantInfo.length > 0 ? variantInfo.join(', ') : '—';
                return `
                  <tr>
                    <td>${item.product_name || "N/A"}</td>
                    <td style="font-size: 12px; color: #7f8c8d;">${variantText}</td>
                    <td>Rs ${parseFloat(item.product_price || 0).toFixed(2)}</td>
                    <td>${item.quantity || 0}</td>
                    <td>Rs ${itemTotal}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot>
              <tr style="font-weight: bold; background: #f8f9fa;">
                <td colspan="3" style="text-align: right;">Grand Total:</td>
                <td>Rs ${parseFloat(order.total_amount || 0).toFixed(2)}</td>
              </tr>
            </tfoot>
          </table>
        ` : '<p>No items found for this order.</p>'}
      </div>
    </div>
  `;
  
  document.getElementById("orderViewContent").innerHTML = content;
  orderViewModal.style.display = "flex";
}

// Close order view modal
window.closeOrderViewModal = () => {
  orderViewModal.style.display = "none";
};

document.querySelectorAll("#orderViewModal .close").forEach(btn => {
  btn.onclick = closeOrderViewModal;
});

// Edit order
window.editOrder = async (id) => {
  try {
    const [orderResult, itemsResult, deliveryResult] = await Promise.all([
      supabase.from("orders").select("*").eq("id", id).single(),
      supabase.from("order_items").select("*").eq("order_id", id),
      supabase.from("delivery_details").select("*").eq("order_id", id).single()
    ]);
    
    if (orderResult.error) throw orderResult.error;
    
    const order = orderResult.data;
    const items = itemsResult.data || [];
    const delivery = deliveryResult.data || {};
    
    editingOrderId = id;
    orderItems = items.map((item, idx) => ({ 
      id: Date.now() + idx, 
      product_id: item.product_id,
      product_name: item.product_name,
      product_price: item.product_price,
      quantity: item.quantity,
      size_id: item.size_id || null,
      color_id: item.color_id || null,
      size_name: item.size_name || "",
      color_name: item.color_name || ""
    }));
    
    document.getElementById("orderModalTitle").textContent = "Edit Order";
    
    // Populate form
    orderForm.total_items.value = order.total_items || "";
    orderForm.subtotal.value = order.subtotal || "";
    orderForm.delivery_charges.value = order.delivery_charges || 200;
    orderForm.total_amount.value = order.total_amount || "";
    orderForm.payment_method.value = order.payment_method || "Cash on Delivery";
    orderForm.order_status.value = order.order_status || "pending";
    orderForm.estimated_delivery.value = order.estimated_delivery || "3 to 5 business days";
    
    orderForm.full_name.value = delivery.full_name || "";
    orderForm.phone_number.value = delivery.phone_number || "";
    
    // Render order items with variant data
    await renderOrderItems();
    orderForm.email.value = delivery.email || "";
    orderForm.delivery_address.value = delivery.delivery_address || "";
    orderForm.city.value = delivery.city || "";
    orderForm.postal_code.value = delivery.postal_code || "";
    orderForm.province.value = delivery.province || "";
    
    renderOrderItems();
    orderModal.style.display = "flex";
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error Loading Order',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// Delete order
window.deleteOrder = async (id) => {
  const result = await Swal.fire({
    title: 'Are you sure?',
    text: "You want to delete this order? This will also delete all order items and delivery details.",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#e74c3c',
    cancelButtonColor: '#95a5a6',
    confirmButtonText: 'Yes, delete it!',
    cancelButtonText: 'Cancel'
  });
  
  if (!result.isConfirmed) return;
  
  try {
    // Delete order (cascade will delete items and delivery_details)
    const { error } = await supabase
      .from("orders")
      .delete()
      .eq("id", id);
    if (error) throw error;
    
    loadOrders();
    Swal.fire({
      icon: 'success',
      title: 'Deleted!',
      text: 'Order has been deleted successfully.',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error Deleting Order',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// ========== REVIEWS MANAGEMENT ==========

const reviewsContainer = document.getElementById("reviewsContainer");
const addProductReviewBtn = document.getElementById("addProductReviewBtn");
const addWebsiteReviewBtn = document.getElementById("addWebsiteReviewBtn");
const showProductReviewsBtn = document.getElementById("showProductReviewsBtn");
const showWebsiteReviewsBtn = document.getElementById("showWebsiteReviewsBtn");
const productReviewModal = document.getElementById("productReviewModal");
const websiteReviewModal = document.getElementById("websiteReviewModal");
const productReviewForm = document.getElementById("productReviewForm");
const websiteReviewForm = document.getElementById("websiteReviewForm");
let editingProductReviewId = null;
let editingWebsiteReviewId = null;
let currentReviewType = "product"; // "product" or "website"

// Load product reviews
async function loadProductReviews() {
  try {
    const { data: reviews, error } = await supabase
      .from("product_reviews")
      .select(`
        *,
        products:product_id (
          id,
          name,
          brand
        )
      `)
      .order("review_date", { ascending: false });
    
    if (error) throw error;
    
    // Calculate and display statistics
    displayProductReviewsStats(reviews || []);
    displayProductReviews(reviews || []);
    currentReviewType = "product";
    showProductReviewsBtn.style.background = "#3498db";
    showWebsiteReviewsBtn.style.background = "#95a5a6";
  } catch (error) {
    reviewsContainer.innerHTML = `<p class="error">Error loading product reviews: ${error.message}</p>`;
  }
}

// Display product reviews statistics
function displayProductReviewsStats(reviews) {
  if (!reviews || reviews.length === 0) {
    document.getElementById("reviewsStatsContainer").innerHTML = "";
    return;
  }

  const totalReviews = reviews.length;
  const ratings = reviews.map(r => parseInt(r.rating) || 0).filter(r => r > 0);
  const averageRating = ratings.length > 0 
    ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)
    : "0.0";
  
  // Calculate rating distribution
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  ratings.forEach(rating => {
    if (rating >= 1 && rating <= 5) {
      distribution[rating]++;
    }
  });

  // Calculate percentages
  const percentages = {};
  Object.keys(distribution).forEach(rating => {
    percentages[rating] = totalReviews > 0 
      ? ((distribution[rating] / totalReviews) * 100).toFixed(1)
      : "0.0";
  });

  // Generate star display (yellow filled stars)
  const fullStars = Math.floor(parseFloat(averageRating));
  const hasHalfStar = parseFloat(averageRating) % 1 >= 0.5;
  const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

  let starsHTML = "";
  for (let i = 0; i < fullStars; i++) {
    starsHTML += '<span class="star-filled">★</span>';
  }
  if (hasHalfStar) {
    starsHTML += '<span class="star-half">★</span>';
  }
  for (let i = 0; i < emptyStars; i++) {
    starsHTML += '<span class="star-empty">★</span>';
  }

  const statsHTML = `
    <div class="reviews-stats-card">
      <div class="stats-header">
        <div class="stats-rating">
          <div class="rating-number">${averageRating}</div>
          <div class="rating-stars">${starsHTML}</div>
          <div class="rating-text">Based on ${totalReviews} reviews</div>
        </div>
      </div>
      <div class="stats-breakdown">
        <h4>Rating Distribution</h4>
        ${[5, 4, 3, 2, 1].map(rating => `
          <div class="rating-bar-row">
            <div class="rating-label">
              <span>${rating} star${rating > 1 ? 's' : ''}</span>
              <span class="rating-count">${distribution[rating]} (${percentages[rating]}%)</span>
            </div>
            <div class="progress-bar-container">
              <div class="progress-bar" style="width: ${percentages[rating]}%; background: ${getRatingColor(rating)};"></div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById("reviewsStatsContainer").innerHTML = statsHTML;
}

// Load website reviews
async function loadWebsiteReviews() {
  try {
    const { data: reviews, error } = await supabase
      .from("website_reviews")
      .select("*")
      .order("review_date", { ascending: false });
    
    if (error) throw error;
    
    // Calculate and display statistics
    displayWebsiteReviewsStats(reviews || []);
    displayWebsiteReviews(reviews || []);
    currentReviewType = "website";
    showWebsiteReviewsBtn.style.background = "#9b59b6";
    showProductReviewsBtn.style.background = "#95a5a6";
  } catch (error) {
    reviewsContainer.innerHTML = `<p class="error">Error loading website reviews: ${error.message}</p>`;
  }
}

// Display website reviews statistics
function displayWebsiteReviewsStats(reviews) {
  if (!reviews || reviews.length === 0) {
    document.getElementById("reviewsStatsContainer").innerHTML = "";
    return;
  }

  const totalReviews = reviews.length;
  const ratings = reviews.map(r => parseInt(r.rating) || 0).filter(r => r > 0);
  const averageRating = ratings.length > 0 
    ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)
    : "0.0";
  
  // Calculate rating distribution
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  ratings.forEach(rating => {
    if (rating >= 1 && rating <= 5) {
      distribution[rating]++;
    }
  });

  // Calculate percentages
  const percentages = {};
  Object.keys(distribution).forEach(rating => {
    percentages[rating] = totalReviews > 0 
      ? ((distribution[rating] / totalReviews) * 100).toFixed(1)
      : "0.0";
  });

  // Generate star display (yellow filled stars)
  const fullStars = Math.floor(parseFloat(averageRating));
  const hasHalfStar = parseFloat(averageRating) % 1 >= 0.5;
  const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

  let starsHTML = "";
  for (let i = 0; i < fullStars; i++) {
    starsHTML += '<span class="star-filled">★</span>';
  }
  if (hasHalfStar) {
    starsHTML += '<span class="star-half">★</span>';
  }
  for (let i = 0; i < emptyStars; i++) {
    starsHTML += '<span class="star-empty">★</span>';
  }

  const statsHTML = `
    <div class="reviews-stats-card">
      <div class="stats-header">
        <div class="stats-rating">
          <div class="rating-number">${averageRating}</div>
          <div class="rating-stars">${starsHTML}</div>
          <div class="rating-text">Based on ${totalReviews} reviews</div>
        </div>
      </div>
      <div class="stats-breakdown">
        <h4>Rating Distribution</h4>
        ${[5, 4, 3, 2, 1].map(rating => `
          <div class="rating-bar-row">
            <div class="rating-label">
              <span>${rating} star${rating > 1 ? 's' : ''}</span>
              <span class="rating-count">${distribution[rating]} (${percentages[rating]}%)</span>
            </div>
            <div class="progress-bar-container">
              <div class="progress-bar" style="width: ${percentages[rating]}%; background: ${getRatingColor(rating)};"></div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById("reviewsStatsContainer").innerHTML = statsHTML;
}

// Get color for rating
function getRatingColor(rating) {
  const colors = {
    5: '#27ae60', // Green
    4: '#2ecc71', // Light green
    3: '#f39c12', // Orange
    2: '#e67e22', // Dark orange
    1: '#e74c3c'  // Red
  };
  return colors[rating] || '#95a5a6';
}

// Display product reviews
function displayProductReviews(reviews) {
  if (!reviews || reviews.length === 0) {
    reviewsContainer.innerHTML = `<p class="empty-state">No product reviews found. Add your first review!</p>`;
    return;
  }

  reviewsContainer.innerHTML = "";
  reviews.forEach(review => {
    const div = document.createElement("div");
    div.classList.add("card", "review-card");
    
    const product = review.products || {};
    const reviewDate = review.review_date 
      ? new Date(review.review_date).toLocaleDateString() 
      : "N/A";
    
    const stars = "⭐".repeat(review.rating) + "☆".repeat(5 - review.rating);
    
    div.innerHTML = `
      <div class="card-header">
        <h3>${review.user_name}</h3>
        <div style="display: flex; gap: 8px; align-items: center;">
          <span style="font-size: 18px;">${stars}</span>
          ${review.is_verified_purchase ? '<span class="badge badge-verified">✓ Verified</span>' : ''}
        </div>
      </div>
      <div class="card-body">
        <p><strong>Product:</strong> ${product.name || `ID: ${review.product_id}`}</p>
        ${product.brand ? `<p><strong>Brand:</strong> ${product.brand}</p>` : ''}
        <p><strong>Rating:</strong> ${review.rating}/5</p>
        <p class="review-text">${review.review_text}</p>
        <p style="color: #7f8c8d; font-size: 12px; margin-top: 12px;">
          <strong>📅 Date:</strong> ${reviewDate} | 
          <strong>👍 Helpful:</strong> ${review.helpful_count || 0}
        </p>
      </div>
      <div class="card-actions">
        <button class="btn-edit" onclick="editProductReview(${review.id})">Edit</button>
        <button class="btn-delete" onclick="deleteProductReview(${review.id})">Delete</button>
      </div>
    `;
    reviewsContainer.appendChild(div);
  });
}

// Display website reviews
function displayWebsiteReviews(reviews) {
  if (!reviews || reviews.length === 0) {
    reviewsContainer.innerHTML = `<p class="empty-state">No website reviews found. Add your first review!</p>`;
    return;
  }

  reviewsContainer.innerHTML = "";
  reviews.forEach(review => {
    const div = document.createElement("div");
    div.classList.add("card", "review-card");
    
    const reviewDate = review.review_date 
      ? new Date(review.review_date).toLocaleDateString() 
      : "N/A";
    
    const stars = "⭐".repeat(review.rating) + "☆".repeat(5 - review.rating);
    
    div.innerHTML = `
      <div class="card-header">
        <h3>${review.user_name}</h3>
        <div style="display: flex; gap: 8px; align-items: center;">
          <span style="font-size: 18px;">${stars}</span>
          ${review.is_featured ? '<span class="badge badge-featured">⭐ Featured</span>' : ''}
        </div>
      </div>
      <div class="card-body">
        <p><strong>Rating:</strong> ${review.rating}/5</p>
        <p class="review-text">${review.review_text}</p>
        <p style="color: #7f8c8d; font-size: 12px; margin-top: 12px;">
          <strong>📅 Date:</strong> ${reviewDate} | 
          <strong>👍 Helpful:</strong> ${review.helpful_count || 0}
        </p>
      </div>
      <div class="card-actions">
        <button class="btn-edit" onclick="editWebsiteReview(${review.id})">Edit</button>
        <button class="btn-delete" onclick="deleteWebsiteReview(${review.id})">Delete</button>
      </div>
    `;
    reviewsContainer.appendChild(div);
  });
}

// Event listeners
showProductReviewsBtn.addEventListener("click", () => {
  loadProductReviews();
});

showWebsiteReviewsBtn.addEventListener("click", () => {
  loadWebsiteReviews();
});

// Open product review modal
addProductReviewBtn.addEventListener("click", async () => {
  editingProductReviewId = null;
  productReviewForm.reset();
  document.getElementById("productReviewModalTitle").textContent = "Add Product Review";
  
  // Load products for dropdown
  const { data: products } = await supabase.from("products").select("id, name").order("name");
  const productSelect = document.getElementById("productSelect");
  productSelect.innerHTML = '<option value="">Select Product</option>';
  if (products) {
    products.forEach(product => {
      const option = document.createElement("option");
      option.value = product.id;
      option.textContent = product.name;
      productSelect.appendChild(option);
    });
  }
  
  productReviewModal.style.display = "flex";
});

// Open website review modal
addWebsiteReviewBtn.addEventListener("click", () => {
  editingWebsiteReviewId = null;
  websiteReviewForm.reset();
  document.getElementById("websiteReviewModalTitle").textContent = "Add Website Review";
  websiteReviewModal.style.display = "flex";
});

// Close modals
window.closeProductReviewModal = () => {
  productReviewModal.style.display = "none";
  editingProductReviewId = null;
  productReviewForm.reset();
};

window.closeWebsiteReviewModal = () => {
  websiteReviewModal.style.display = "none";
  editingWebsiteReviewId = null;
  websiteReviewForm.reset();
};

document.querySelectorAll("#productReviewModal .close").forEach(btn => {
  btn.onclick = closeProductReviewModal;
});

document.querySelectorAll("#websiteReviewModal .close").forEach(btn => {
  btn.onclick = closeWebsiteReviewModal;
});

window.onclick = (e) => {
  if (e.target == userModal) closeUserModal();
  if (e.target == productModal) closeProductModal();
  if (e.target == orderModal) closeOrderModal();
  if (e.target == orderViewModal) closeOrderViewModal();
  if (e.target == productReviewModal) closeProductReviewModal();
  if (e.target == websiteReviewModal) closeWebsiteReviewModal();
  if (e.target == addressModal) closeAddressModal();
  if (e.target == cartModal) closeCartModal();
};

// Add/Edit product review
productReviewForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const formData = new FormData(productReviewForm);
  const reviewData = {
    product_id: parseInt(formData.get("product_id")),
    user_name: formData.get("user_name"),
    rating: parseInt(formData.get("rating")),
    review_text: formData.get("review_text"),
    is_verified_purchase: formData.get("is_verified_purchase") ? true : false,
    helpful_count: parseInt(formData.get("helpful_count")) || 0
  };

  try {
    if (editingProductReviewId) {
      const { error } = await supabase
        .from("product_reviews")
        .update(reviewData)
        .eq("id", editingProductReviewId);
      if (error) throw error;
    } else {
      const { error } = await supabase
        .from("product_reviews")
        .insert([reviewData]);
      if (error) throw error;
    }
    
    closeProductReviewModal();
    loadProductReviews();
    Swal.fire({
      icon: 'success',
      title: 'Success!',
      text: editingProductReviewId ? 'Review updated successfully!' : 'Review added successfully!',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
});

// Add/Edit website review
websiteReviewForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const formData = new FormData(websiteReviewForm);
  const reviewData = {
    user_name: formData.get("user_name"),
    rating: parseInt(formData.get("rating")),
    review_text: formData.get("review_text"),
    is_featured: formData.get("is_featured") ? true : false,
    helpful_count: parseInt(formData.get("helpful_count")) || 0
  };

  try {
    if (editingWebsiteReviewId) {
      const { error } = await supabase
        .from("website_reviews")
        .update(reviewData)
        .eq("id", editingWebsiteReviewId);
      if (error) throw error;
    } else {
      const { error } = await supabase
        .from("website_reviews")
        .insert([reviewData]);
      if (error) throw error;
    }
    
    closeWebsiteReviewModal();
    loadWebsiteReviews();
    Swal.fire({
      icon: 'success',
      title: 'Success!',
      text: editingWebsiteReviewId ? 'Review updated successfully!' : 'Review added successfully!',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
});

// Edit product review
window.editProductReview = async (id) => {
  try {
    const { data, error } = await supabase
      .from("product_reviews")
      .select(`
        *,
        products:product_id (
          id,
          name
        )
      `)
      .eq("id", id)
      .single();
    if (error) throw error;
    
    editingProductReviewId = id;
    document.getElementById("productReviewModalTitle").textContent = "Edit Product Review";
    
    // Load products for dropdown
    const { data: products } = await supabase.from("products").select("id, name").order("name");
    const productSelect = document.getElementById("productSelect");
    productSelect.innerHTML = '<option value="">Select Product</option>';
    if (products) {
      products.forEach(product => {
        const option = document.createElement("option");
        option.value = product.id;
        option.textContent = product.name;
        if (product.id === data.product_id) option.selected = true;
        productSelect.appendChild(option);
      });
    }
    
    productReviewForm.user_name.value = data.user_name || "";
    productReviewForm.rating.value = data.rating || 5;
    productReviewForm.review_text.value = data.review_text || "";
    productReviewForm.is_verified_purchase.checked = data.is_verified_purchase || false;
    productReviewForm.helpful_count.value = data.helpful_count || 0;
    
    productReviewModal.style.display = "flex";
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error Loading Review',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// Edit website review
window.editWebsiteReview = async (id) => {
  try {
    const { data, error } = await supabase
      .from("website_reviews")
      .select("*")
      .eq("id", id)
      .single();
    if (error) throw error;
    
    editingWebsiteReviewId = id;
    document.getElementById("websiteReviewModalTitle").textContent = "Edit Website Review";
    
    websiteReviewForm.user_name.value = data.user_name || "";
    websiteReviewForm.rating.value = data.rating || 5;
    websiteReviewForm.review_text.value = data.review_text || "";
    websiteReviewForm.is_featured.checked = data.is_featured || false;
    websiteReviewForm.helpful_count.value = data.helpful_count || 0;
    
    websiteReviewModal.style.display = "flex";
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error Loading Review',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// Delete product review
window.deleteProductReview = async (id) => {
  const result = await Swal.fire({
    title: 'Are you sure?',
    text: "You want to delete this product review?",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#e74c3c',
    cancelButtonColor: '#95a5a6',
    confirmButtonText: 'Yes, delete it!',
    cancelButtonText: 'Cancel'
  });
  
  if (!result.isConfirmed) return;
  
  try {
    const { error } = await supabase
      .from("product_reviews")
      .delete()
      .eq("id", id);
    if (error) throw error;
    loadProductReviews();
    Swal.fire({
      icon: 'success',
      title: 'Deleted!',
      text: 'Review has been deleted successfully.',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error Deleting Review',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// Delete website review
window.deleteWebsiteReview = async (id) => {
  const result = await Swal.fire({
    title: 'Are you sure?',
    text: "You want to delete this website review?",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#e74c3c',
    cancelButtonColor: '#95a5a6',
    confirmButtonText: 'Yes, delete it!',
    cancelButtonText: 'Cancel'
  });
  
  if (!result.isConfirmed) return;
  
  try {
    const { error } = await supabase
      .from("website_reviews")
      .delete()
      .eq("id", id);
    if (error) throw error;
    loadWebsiteReviews();
    Swal.fire({
      icon: 'success',
      title: 'Deleted!',
      text: 'Review has been deleted successfully.',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error Deleting Review',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// ========== SAVED ADDRESSES MANAGEMENT ==========

let addressesContainer, addAddressBtn, addressFilter, addressModal, addressForm;
let editingAddressId = null;
let allAddresses = [];

// Initialize address elements when DOM is ready
function initializeAddressElements() {
  addressesContainer = document.getElementById("addressesContainer");
  addAddressBtn = document.getElementById("addAddressBtn");
  addressFilter = document.getElementById("addressFilter");
  addressModal = document.getElementById("addressModal");
  addressForm = document.getElementById("addressForm");
  
  if (!addressesContainer || !addAddressBtn || !addressModal || !addressForm) {
    console.error("Address elements not found in DOM");
    return false;
  }
  
  return true;
}

// Load saved addresses
async function loadAddresses() {
  if (!initializeAddressElements()) {
    Swal.fire({
      icon: 'error',
      title: 'Error',
      text: 'Address management elements not found. Please refresh the page.',
      confirmButtonColor: '#e74c3c'
    });
    return;
  }
  
  try {
    addressesContainer.innerHTML = `<div style="text-align: center; padding: 40px;"><p>Loading addresses...</p></div>`;
    
    // Load addresses with user profiles
    const { data: addresses, error: addressesError } = await supabase
      .from("saved_addresses")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (addressesError) {
      console.error("Addresses error:", addressesError);
      throw addressesError;
    }
    
    if (!addresses || addresses.length === 0) {
      addressesContainer.innerHTML = `<p class="empty-state">No saved addresses found.</p>`;
      return;
    }

    // Get unique user IDs
    const userIds = [...new Set(addresses.map(a => a.user_id).filter(id => id !== null))];
    
    // Load user profiles
    let userProfiles = {};
    if (userIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, email, full_name, phone_number")
        .in("id", userIds);
      
      if (profilesError) {
        console.error("Profiles error:", profilesError);
      } else if (profiles) {
        profiles.forEach(profile => {
          userProfiles[profile.id] = profile;
        });
      }
    }

    // Map addresses with user info
    allAddresses = addresses.map(address => ({
      ...address,
      user: userProfiles[address.user_id] || null
    }));
    
    filterAddresses();
  } catch (error) {
    console.error("Error loading addresses:", error);
    addressesContainer.innerHTML = `<p class="error">Error loading addresses: ${error.message}</p>`;
    Swal.fire({
      icon: 'error',
      title: 'Error Loading Addresses',
      html: `Error: ${error.message}<br><br><small>This might be due to Row Level Security (RLS) policies. Make sure admin has access to view saved_addresses.</small>`,
      confirmButtonColor: '#e74c3c'
    });
  }
}

// Filter addresses
function filterAddresses() {
  if (!allAddresses || allAddresses.length === 0) {
    addressesContainer.innerHTML = `<p class="empty-state">No addresses found.</p>`;
    return;
  }
  
  const filterValue = addressFilter ? addressFilter.value : "all";
  let filteredAddresses = allAddresses;
  
  if (filterValue === "default") {
    filteredAddresses = allAddresses.filter(addr => addr.is_default === true);
  }
  
  displayAddresses(filteredAddresses);
}

// Display addresses
function displayAddresses(addresses) {
  addressesContainer.innerHTML = "";
  
  addresses.forEach(address => {
    const div = document.createElement("div");
    div.classList.add("card", "address-card");
    
    const user = address.user || {};
    const createdDate = address.created_at 
      ? new Date(address.created_at).toLocaleDateString() 
      : "N/A";
    
    div.innerHTML = `
      <div class="card-header">
        <h3>${address.address_label || "Address"}</h3>
        ${address.is_default ? '<span class="badge" style="background: #27ae60; color: white;">Default</span>' : ''}
      </div>
      <div class="card-body">
        ${user.full_name || user.email ? `
          <div class="user-preview" style="background: #e3f2fd; padding: 12px; border-radius: 6px; margin-bottom: 12px;">
            <p><strong>👤 User:</strong> ${user.full_name || user.email || "N/A"}</p>
            <p><strong>📧 Email:</strong> ${user.email || "N/A"}</p>
          </div>
        ` : ''}
        <div class="address-info">
          <p><strong>📋 Label:</strong> ${address.address_label || "N/A"}</p>
          <p><strong>👤 Name:</strong> ${address.full_name || "N/A"}</p>
          <p><strong>📞 Phone:</strong> ${address.phone_number || "N/A"}</p>
          ${address.email ? `<p><strong>📧 Email:</strong> ${address.email}</p>` : ''}
          <p><strong>📍 Address:</strong> ${address.delivery_address || "N/A"}</p>
          <p><strong>🏙️ City:</strong> ${address.city || "N/A"}</p>
          <p><strong>🗺️ Province:</strong> ${address.province || "N/A"}</p>
          ${address.postal_code ? `<p><strong>📮 Postal Code:</strong> ${address.postal_code}</p>` : ''}
          <p><strong>📅 Created:</strong> ${createdDate}</p>
        </div>
      </div>
      <div class="card-actions">
        <button class="btn-edit" onclick="editAddress('${address.id}')">Edit</button>
        <button class="btn-delete" onclick="deleteAddress('${address.id}')">Delete</button>
      </div>
    `;
    addressesContainer.appendChild(div);
  });
}

// Open address modal
if (addAddressBtn) {
  addAddressBtn.addEventListener("click", async () => {
    if (!initializeAddressElements()) return;
    
    editingAddressId = null;
    addressForm.reset();
    document.getElementById("addressModalTitle").textContent = "Add Address";
    
    // Load users for dropdown
    try {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, email, full_name")
        .order("full_name");
      
      if (profilesError) {
        Swal.fire({
          icon: 'warning',
          title: 'Warning',
          text: 'Could not load users. You can still add an address manually.',
          confirmButtonColor: '#f39c12'
        });
      }
      
      const userSelect = document.getElementById("addressUserSelect");
      if (userSelect) {
        userSelect.innerHTML = '<option value="">Select User</option>';
        if (profiles && profiles.length > 0) {
          profiles.forEach(profile => {
            const option = document.createElement("option");
            option.value = profile.id;
            option.textContent = `${profile.full_name || profile.email} (${profile.email})`;
            userSelect.appendChild(option);
          });
        } else {
          userSelect.innerHTML = '<option value="">No users found</option>';
        }
      }
    } catch (err) {
      console.error("Error loading users:", err);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Could not load users: ' + err.message,
        confirmButtonColor: '#e74c3c'
      });
    }
    
    addressModal.style.display = "flex";
  });
}

// Close address modal
window.closeAddressModal = () => {
  addressModal.style.display = "none";
  editingAddressId = null;
  addressForm.reset();
};

document.querySelectorAll("#addressModal .close").forEach(btn => {
  btn.onclick = closeAddressModal;
});

// Add filter event listener
if (addressFilter) {
  addressFilter.addEventListener("change", () => {
    filterAddresses();
  });
}

// Add/Edit address
if (addressForm) {
  addressForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    
    if (!initializeAddressElements()) return;
    
    const formData = new FormData(addressForm);
    
    // Validate required fields
    if (!formData.get("user_id") || formData.get("user_id").trim() === "") {
      Swal.fire({
        icon: 'warning',
        title: 'Validation Error',
        text: 'Please select a user.',
        confirmButtonColor: '#f39c12'
      });
      return;
    }
    
    if (!formData.get("address_label") || !formData.get("full_name") || !formData.get("phone_number") || !formData.get("delivery_address") || !formData.get("city") || !formData.get("province")) {
      Swal.fire({
        icon: 'warning',
        title: 'Validation Error',
        text: 'Please fill in all required fields.',
        confirmButtonColor: '#f39c12'
      });
      return;
    }
    
    const addressData = {
      user_id: formData.get("user_id"),
      address_label: formData.get("address_label"),
      full_name: formData.get("full_name"),
      phone_number: formData.get("phone_number"),
      email: formData.get("email") || null,
      delivery_address: formData.get("delivery_address"),
      city: formData.get("city"),
      province: formData.get("province"),
      postal_code: formData.get("postal_code") || null,
      is_default: formData.get("is_default") ? true : false
    };

    try {
      if (editingAddressId) {
        const { data, error } = await supabase
          .from("saved_addresses")
          .update(addressData)
          .eq("id", editingAddressId)
          .select();
        
        if (error) {
          console.error("Update error:", error);
          throw error;
        }
      } else {
        const { data, error } = await supabase
          .from("saved_addresses")
          .insert([addressData])
          .select();
        
        if (error) {
          console.error("Insert error:", error);
          throw error;
        }
      }
      
      closeAddressModal();
      loadAddresses();
      Swal.fire({
        icon: 'success',
        title: 'Success!',
        text: editingAddressId ? 'Address updated successfully!' : 'Address added successfully!',
        timer: 2000,
        showConfirmButton: false
      });
    } catch (error) {
      console.error("Address save error:", error);
      Swal.fire({
        icon: 'error',
        title: 'Error Saving Address',
        html: `Error: ${error.message}<br><br><small>This might be due to Row Level Security (RLS) policies. Make sure admin has access to insert/update saved_addresses.</small>`,
        confirmButtonColor: '#e74c3c'
      });
    }
  });
}

// Edit address
window.editAddress = async (id) => {
  if (!initializeAddressElements()) {
    Swal.fire({
      icon: 'error',
      title: 'Error',
      text: 'Address management elements not found.',
      confirmButtonColor: '#e74c3c'
    });
    return;
  }
  
  try {
    editingAddressId = id;
    
    const { data: address, error } = await supabase
      .from("saved_addresses")
      .select("*")
      .eq("id", id)
      .single();
    
    if (error) {
      console.error("Load address error:", error);
      throw error;
    }
    
    // Load users for dropdown
    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select("id, email, full_name")
      .order("full_name");
    
    if (profilesError) {
      console.error("Load profiles error:", profilesError);
    }
    
    const userSelect = document.getElementById("addressUserSelect");
    if (userSelect) {
      userSelect.innerHTML = '<option value="">Select User</option>';
      if (profiles && profiles.length > 0) {
        profiles.forEach(profile => {
          const option = document.createElement("option");
          option.value = profile.id;
          option.textContent = `${profile.full_name || profile.email} (${profile.email})`;
          if (profile.id === address.user_id) option.selected = true;
          userSelect.appendChild(option);
        });
      }
    }
    
    // Populate form
    if (addressForm.user_id) addressForm.user_id.value = address.user_id || "";
    if (addressForm.address_label) addressForm.address_label.value = address.address_label || "";
    if (addressForm.full_name) addressForm.full_name.value = address.full_name || "";
    if (addressForm.phone_number) addressForm.phone_number.value = address.phone_number || "";
    if (addressForm.email) addressForm.email.value = address.email || "";
    if (addressForm.delivery_address) addressForm.delivery_address.value = address.delivery_address || "";
    if (addressForm.city) addressForm.city.value = address.city || "";
    if (addressForm.province) addressForm.province.value = address.province || "";
    if (addressForm.postal_code) addressForm.postal_code.value = address.postal_code || "";
    if (addressForm.is_default) addressForm.is_default.checked = address.is_default || false;
    
    document.getElementById("addressModalTitle").textContent = "Edit Address";
    addressModal.style.display = "flex";
  } catch (error) {
    console.error("Edit address error:", error);
    Swal.fire({
      icon: 'error',
      title: 'Error Loading Address',
      html: `Error: ${error.message}<br><br><small>This might be due to Row Level Security (RLS) policies.</small>`,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// Delete address
window.deleteAddress = async (id) => {
  const result = await Swal.fire({
    title: 'Are you sure?',
    text: "You want to delete this address?",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#e74c3c',
    cancelButtonColor: '#95a5a6',
    confirmButtonText: 'Yes, delete it!',
    cancelButtonText: 'Cancel'
  });
  
  if (!result.isConfirmed) return;
  
  try {
    const { error } = await supabase
      .from("saved_addresses")
      .delete()
      .eq("id", id);
    
    if (error) throw error;
    
    loadAddresses();
    Swal.fire({
      icon: 'success',
      title: 'Deleted!',
      text: 'Address has been deleted successfully.',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error Deleting Address',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// ========== CART MANAGEMENT ==========

let cartContainer, addCartItemBtn, cartFilter, cartModal, cartForm;
let editingCartId = null;
let allCartItems = [];

// Initialize cart elements when DOM is ready
function initializeCartElements() {
  cartContainer = document.getElementById("cartContainer");
  addCartItemBtn = document.getElementById("addCartItemBtn");
  cartFilter = document.getElementById("cartFilter");
  cartModal = document.getElementById("cartModal");
  cartForm = document.getElementById("cartForm");
  
  if (!cartContainer || !addCartItemBtn || !cartModal || !cartForm) {
    console.error("Cart elements not found in DOM");
    return false;
  }
  
  return true;
}

// Load cart items
async function loadCartItems() {
  if (!initializeCartElements()) {
    Swal.fire({
      icon: 'error',
      title: 'Error',
      text: 'Cart management elements not found. Please refresh the page.',
      confirmButtonColor: '#e74c3c'
    });
    return;
  }
  
  try {
    cartContainer.innerHTML = `<div style="text-align: center; padding: 40px;"><p>Loading cart items...</p></div>`;
    
    // Simple direct query - get all cart items
    const { data: cartData, error: cartError } = await supabase
      .from("user_cart")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(500);
    
    if (cartError) {
      console.error("Cart query error:", cartError);
      throw cartError;
    }
    
    console.log("Cart data loaded:", cartData?.length || 0, "items");
    console.log("Cart data:", cartData);
    
    if (!cartData || cartData.length === 0) {
      cartContainer.innerHTML = `
        <div style="text-align: center; padding: 40px;">
          <p class="empty-state">No cart items found.</p>
          <p style="color: #7f8c8d; font-size: 14px; margin-top: 10px;">
            If you know data exists, check:<br>
            1. RLS policies (run the admin RLS policies SQL)<br>
            2. Browser console for errors
          </p>
        </div>
      `;
      return;
    }

    // Get unique user IDs and product IDs
    const userIds = [...new Set(cartData.map(c => c.user_id).filter(id => id !== null))];
    const productIds = [...new Set(cartData.map(c => c.product_id).filter(id => id !== null))];
    
    console.log("User IDs:", userIds.length, "Product IDs:", productIds.length);
    
    // Load user profiles
    let userProfiles = {};
    if (userIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, email, full_name")
        .in("id", userIds);
      
      if (profilesError) {
        console.error("Profiles error:", profilesError);
      } else if (profiles) {
        profiles.forEach(profile => {
          userProfiles[profile.id] = profile;
        });
      }
    }
    
    // Load product details
    let products = {};
    if (productIds.length > 0) {
      const { data: productData, error: productError } = await supabase
        .from("products")
        .select("id, name, preview, price, final_price")
        .in("id", productIds);
      
      if (productError) {
        console.error("Products error:", productError);
      } else if (productData) {
        // Store products with both original ID and string ID as keys to handle type mismatches
        productData.forEach(product => {
          products[product.id] = product;
          products[String(product.id)] = product; // Also store as string for lookup
        });
      }
    }
    
    console.log("Products loaded:", Object.keys(products).length);

    // Map cart items with user and product info
    allCartItems = cartData.map(item => {
      // Handle product_id type mismatch (try both original and string version)
      const product = products[item.product_id] || products[String(item.product_id)] || null;
      
      return {
        ...item,
        user: userProfiles[item.user_id] || null,
        product: product,
        product_name: product?.name || `Product ID: ${item.product_id}`,
        product_preview: product?.preview || "",
        product_price: product?.price || 0,
        product_final_price: product?.final_price || product?.price || 0
      };
    });
    
    console.log("All cart items mapped:", allCartItems.length);
    filterCartItems();
  } catch (error) {
    console.error("Error loading cart items:", error);
    cartContainer.innerHTML = `<p class="error">Error loading cart items: ${error.message}</p>`;
    Swal.fire({
      icon: 'error',
      title: 'Error Loading Cart Items',
      html: `Error: ${error.message}<br><br><small>This might be due to Row Level Security (RLS) policies. Make sure admin has access to view user_cart.</small>`,
      confirmButtonColor: '#e74c3c'
    });
  }
}

// Filter cart items
function filterCartItems() {
  if (!allCartItems || allCartItems.length === 0) {
    cartContainer.innerHTML = `<p class="empty-state">No cart items found.</p>`;
    return;
  }
  
  const filterValue = cartFilter ? cartFilter.value : "all";
  let filteredItems = allCartItems;
  
  // Group by user if needed
  if (filterValue === "user") {
    const groupedByUser = {};
    filteredItems.forEach(item => {
      const userId = item.user_id;
      if (!groupedByUser[userId]) {
        groupedByUser[userId] = {
          user: item.user,
          items: []
        };
      }
      groupedByUser[userId].items.push(item);
    });
    displayCartItemsGrouped(groupedByUser);
    return;
  }
  
  displayCartItems(filteredItems);
}

// Display cart items grouped by user
function displayCartItemsGrouped(groupedData) {
  cartContainer.innerHTML = "";
  
  Object.keys(groupedData).forEach(userId => {
    const group = groupedData[userId];
    const user = group.user || {};
    const totalValue = group.items.reduce((sum, item) => {
      return sum + (parseFloat(item.product_final_price || 0) * parseInt(item.quantity || 0));
    }, 0);
    
    const div = document.createElement("div");
    div.classList.add("card", "cart-group-card");
    div.style.marginBottom = "20px";
    
    div.innerHTML = `
      <div class="card-header">
        <h3>${user.full_name || user.email || "Unknown User"}</h3>
        <span class="badge" style="background: #3498db; color: white;">${group.items.length} item(s)</span>
      </div>
      <div class="card-body">
        <div class="user-preview" style="background: #e3f2fd; padding: 12px; border-radius: 6px; margin-bottom: 12px;">
          <p><strong>👤 User:</strong> ${user.full_name || user.email || "N/A"}</p>
          <p><strong>📧 Email:</strong> ${user.email || "N/A"}</p>
          <p><strong>💰 Total Cart Value:</strong> Rs. ${totalValue.toFixed(2)}</p>
        </div>
        <div class="cart-items-list">
          ${group.items.map(item => `
            <div class="cart-item-row" style="display: flex; align-items: center; padding: 12px; border-bottom: 1px solid #e0e6ed; gap: 15px;">
              ${item.product_preview ? `<img src="${item.product_preview}" alt="${item.product_name}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 6px;">` : ''}
              <div style="flex: 1;">
                <p style="margin: 0; font-weight: 600;">${item.product_name}</p>
                <p style="margin: 4px 0; color: #666; font-size: 14px;">Quantity: ${item.quantity}</p>
                <p style="margin: 0; color: #27ae60; font-weight: 600;">Rs. ${(parseFloat(item.product_final_price || 0) * parseInt(item.quantity || 0)).toFixed(2)}</p>
              </div>
              <div>
                <button class="btn-edit" onclick="editCartItem('${item.id}')" style="margin-right: 8px;">Edit</button>
                <button class="btn-delete" onclick="deleteCartItem('${item.id}')">Delete</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    cartContainer.appendChild(div);
  });
}

// Display cart items
function displayCartItems(items) {
  cartContainer.innerHTML = "";
  
  items.forEach(item => {
    const div = document.createElement("div");
    div.classList.add("card", "cart-card");
    
    const user = item.user || {};
    const createdDate = item.created_at 
      ? new Date(item.created_at).toLocaleDateString() 
      : "N/A";
    const updatedDate = item.updated_at 
      ? new Date(item.updated_at).toLocaleDateString() 
      : "N/A";
    const itemTotal = parseFloat(item.product_final_price || 0) * parseInt(item.quantity || 0);
    
    div.innerHTML = `
      <div class="card-header">
        <h3>${item.product_name || "Unknown Product"}</h3>
        <span class="badge" style="background: #27ae60; color: white;">Qty: ${item.quantity}</span>
      </div>
      <div class="card-body">
        ${user.full_name || user.email ? `
          <div class="user-preview" style="background: #e3f2fd; padding: 12px; border-radius: 6px; margin-bottom: 12px;">
            <p><strong>👤 User:</strong> ${user.full_name || user.email || "N/A"}</p>
            <p><strong>📧 Email:</strong> ${user.email || "N/A"}</p>
          </div>
        ` : ''}
        ${item.product_preview ? `
          <div style="text-align: center; margin-bottom: 12px;">
            <img src="${item.product_preview}" alt="${item.product_name}" style="max-width: 200px; max-height: 200px; border-radius: 6px;">
          </div>
        ` : ''}
        <div class="cart-item-info">
          <p><strong>📦 Product:</strong> ${item.product_name || "N/A"}</p>
          <p><strong>🔢 Quantity:</strong> ${item.quantity || "N/A"}</p>
          <p><strong>💰 Unit Price:</strong> Rs. ${parseFloat(item.product_final_price || 0).toFixed(2)}</p>
          <p><strong>💵 Total:</strong> Rs. ${itemTotal.toFixed(2)}</p>
          <p><strong>📅 Added:</strong> ${createdDate}</p>
          <p><strong>🔄 Updated:</strong> ${updatedDate}</p>
        </div>
      </div>
      <div class="card-actions">
        <button class="btn-edit" onclick="editCartItem('${item.id}')">Edit</button>
        <button class="btn-delete" onclick="deleteCartItem('${item.id}')">Delete</button>
      </div>
    `;
    cartContainer.appendChild(div);
  });
}

// Open cart modal
if (addCartItemBtn) {
  addCartItemBtn.addEventListener("click", async () => {
    if (!initializeCartElements()) return;
    
    editingCartId = null;
    cartForm.reset();
    document.getElementById("cartModalTitle").textContent = "Add Cart Item";
    
    // Load users and products for dropdowns
    try {
      const [usersResult, productsResult] = await Promise.all([
        supabase.from("profiles").select("id, email, full_name").order("full_name"),
        supabase.from("products").select("id, name").order("name")
      ]);
      
      const userSelect = document.getElementById("cartUserSelect");
      const productSelect = document.getElementById("cartProductSelect");
      
      if (userSelect) {
        userSelect.innerHTML = '<option value="">Select User</option>';
        if (usersResult.data && usersResult.data.length > 0) {
          usersResult.data.forEach(profile => {
            const option = document.createElement("option");
            option.value = profile.id;
            option.textContent = `${profile.full_name || profile.email} (${profile.email})`;
            userSelect.appendChild(option);
          });
        }
      }
      
      if (productSelect) {
        productSelect.innerHTML = '<option value="">Select Product</option>';
        if (productsResult.data && productsResult.data.length > 0) {
          productsResult.data.forEach(product => {
            const option = document.createElement("option");
            option.value = product.id;
            option.textContent = product.name;
            productSelect.appendChild(option);
          });
        }
      }
    } catch (err) {
      console.error("Error loading dropdowns:", err);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Could not load users or products: ' + err.message,
        confirmButtonColor: '#e74c3c'
      });
    }
    
    cartModal.style.display = "flex";
  });
}

// Close cart modal
window.closeCartModal = () => {
  if (cartModal) {
    cartModal.style.display = "none";
    editingCartId = null;
    if (cartForm) cartForm.reset();
  }
};

if (cartModal) {
  document.querySelectorAll("#cartModal .close").forEach(btn => {
    btn.onclick = closeCartModal;
  });
}

// Add filter event listener
if (cartFilter) {
  cartFilter.addEventListener("change", () => {
    filterCartItems();
  });
}

// Add/Edit cart item
if (cartForm) {
  cartForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    
    if (!initializeCartElements()) return;
    
    const formData = new FormData(cartForm);
    
    // Validate required fields
    if (!formData.get("user_id") || formData.get("user_id").trim() === "") {
      Swal.fire({
        icon: 'warning',
        title: 'Validation Error',
        text: 'Please select a user.',
        confirmButtonColor: '#f39c12'
      });
      return;
    }
    
    if (!formData.get("product_id") || formData.get("product_id").trim() === "") {
      Swal.fire({
        icon: 'warning',
        title: 'Validation Error',
        text: 'Please select a product.',
        confirmButtonColor: '#f39c12'
      });
      return;
    }
    
    const quantity = parseInt(formData.get("quantity")) || 1;
    if (quantity < 1) {
      Swal.fire({
        icon: 'warning',
        title: 'Validation Error',
        text: 'Quantity must be at least 1.',
        confirmButtonColor: '#f39c12'
      });
      return;
    }
    
    const cartData = {
      user_id: formData.get("user_id"),
      product_id: parseInt(formData.get("product_id")),
      quantity: quantity
    };

    try {
      if (editingCartId) {
        const { data, error } = await supabase
          .from("user_cart")
          .update(cartData)
          .eq("id", editingCartId)
          .select();
        
        if (error) {
          console.error("Update error:", error);
          throw error;
        }
      } else {
        const { data, error } = await supabase
          .from("user_cart")
          .insert([cartData])
          .select();
        
        if (error) {
          console.error("Insert error:", error);
          throw error;
        }
      }
      
      closeCartModal();
      loadCartItems();
      Swal.fire({
        icon: 'success',
        title: 'Success!',
        text: editingCartId ? 'Cart item updated successfully!' : 'Cart item added successfully!',
        timer: 2000,
        showConfirmButton: false
      });
    } catch (error) {
      console.error("Cart save error:", error);
      Swal.fire({
        icon: 'error',
        title: 'Error Saving Cart Item',
        html: `Error: ${error.message}<br><br><small>This might be due to Row Level Security (RLS) policies. Make sure admin has access to insert/update user_cart.</small>`,
        confirmButtonColor: '#e74c3c'
      });
    }
  });
}

// Edit cart item
window.editCartItem = async (id) => {
  if (!initializeCartElements()) {
    Swal.fire({
      icon: 'error',
      title: 'Error',
      text: 'Cart management elements not found.',
      confirmButtonColor: '#e74c3c'
    });
    return;
  }
  
  try {
    editingCartId = id;
    
    const { data: cartItem, error } = await supabase
      .from("user_cart")
      .select("*")
      .eq("id", id)
      .single();
    
    if (error) {
      console.error("Load cart item error:", error);
      throw error;
    }
    
    // Load users and products for dropdowns
    const [usersResult, productsResult] = await Promise.all([
      supabase.from("profiles").select("id, email, full_name").order("full_name"),
      supabase.from("products").select("id, name").order("name")
    ]);
    
    const userSelect = document.getElementById("cartUserSelect");
    const productSelect = document.getElementById("cartProductSelect");
    
    if (userSelect) {
      userSelect.innerHTML = '<option value="">Select User</option>';
      if (usersResult.data && usersResult.data.length > 0) {
        usersResult.data.forEach(profile => {
          const option = document.createElement("option");
          option.value = profile.id;
          option.textContent = `${profile.full_name || profile.email} (${profile.email})`;
          if (profile.id === cartItem.user_id) option.selected = true;
          userSelect.appendChild(option);
        });
      }
    }
    
    if (productSelect) {
      productSelect.innerHTML = '<option value="">Select Product</option>';
      if (productsResult.data && productsResult.data.length > 0) {
        productsResult.data.forEach(product => {
          const option = document.createElement("option");
          option.value = product.id;
          option.textContent = product.name;
          if (product.id === cartItem.product_id) option.selected = true;
          productSelect.appendChild(option);
        });
      }
    }
    
    // Populate form
    if (cartForm.user_id) cartForm.user_id.value = cartItem.user_id || "";
    if (cartForm.product_id) cartForm.product_id.value = cartItem.product_id || "";
    if (cartForm.quantity) cartForm.quantity.value = cartItem.quantity || 1;
    
    document.getElementById("cartModalTitle").textContent = "Edit Cart Item";
    cartModal.style.display = "flex";
  } catch (error) {
    console.error("Edit cart item error:", error);
    Swal.fire({
      icon: 'error',
      title: 'Error Loading Cart Item',
      html: `Error: ${error.message}<br><br><small>This might be due to Row Level Security (RLS) policies.</small>`,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// Delete cart item
window.deleteCartItem = async (id) => {
  const result = await Swal.fire({
    title: 'Are you sure?',
    text: "You want to delete this cart item?",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#e74c3c',
    cancelButtonColor: '#95a5a6',
    confirmButtonText: 'Yes, delete it!',
    cancelButtonText: 'Cancel'
  });
  
  if (!result.isConfirmed) return;
  
  try {
    const { error } = await supabase
      .from("user_cart")
      .delete()
      .eq("id", id);
    
    if (error) throw error;
    
    loadCartItems();
    Swal.fire({
      icon: 'success',
      title: 'Deleted!',
      text: 'Cart item has been deleted successfully.',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error Deleting Cart Item',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// ========== BRANDS MANAGEMENT (Integrated into Products) ==========

const brandModal = document.getElementById("brandModal");
const brandForm = document.getElementById("brandForm");
let editingBrandId = null;

// Brand tab switching
window.switchBrandTab = (tab) => {
  const listTab = document.getElementById("brandListTab");
  const addTab = document.getElementById("brandAddTab");
  const listSection = document.getElementById("brandListSection");
  const brandForm = document.getElementById("brandForm");
  
  if (tab === 'list') {
    listTab.classList.add("active");
    listTab.style.background = "#3498db";
    listTab.style.color = "white";
    addTab.classList.remove("active");
    addTab.style.background = "#95a5a6";
    addTab.style.color = "white";
    listSection.style.display = "block";
    brandForm.style.display = "none";
    loadBrandsForManagement();
  } else if (tab === 'add') {
    addTab.classList.add("active");
    addTab.style.background = "#3498db";
    addTab.style.color = "white";
    listTab.classList.remove("active");
    listTab.style.background = "#95a5a6";
    listTab.style.color = "white";
    listSection.style.display = "none";
    brandForm.style.display = "block";
    editingBrandId = null;
    brandForm.reset();
    document.getElementById("brandModalTitle").textContent = "Add Brand";
  }
};

// Open brand management modal
const manageBrandsBtn = document.getElementById("manageBrandsBtn");
if (manageBrandsBtn) {
  manageBrandsBtn.addEventListener("click", async () => {
    editingBrandId = null;
    brandForm.reset();
    switchBrandTab('list');
    brandModal.style.display = "flex";
  });
}

// Close brand modal
window.closeBrandModal = () => {
  brandModal.style.display = "none";
  editingBrandId = null;
  brandForm.reset();
};

if (brandModal) {
  document.querySelectorAll("#brandModal .close").forEach(btn => {
    btn.onclick = closeBrandModal;
  });
}

// Add/Edit brand
if (brandForm) {
  brandForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const formData = new FormData(brandForm);
    const brandData = {
      name: formData.get("name"),
      slug: formData.get("slug") || null,
      description: formData.get("description") || null,
      logo_url: formData.get("logo_url") || null,
      is_active: formData.get("is_active") ? true : false
    };

    try {
      if (editingBrandId) {
        const { error } = await supabase
          .from("brands")
          .update(brandData)
          .eq("id", editingBrandId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("brands")
          .insert([brandData]);
        if (error) throw error;
      }
      
      closeBrandModal();
      await loadBrandsForDropdown(); // Refresh dropdown
      Swal.fire({
        icon: 'success',
        title: 'Success!',
        text: editingBrandId ? 'Brand updated successfully!' : 'Brand added successfully!',
        timer: 2000,
        showConfirmButton: false
      });
      // Refresh list if in list view
      if (document.getElementById("brandListSection").style.display !== "none") {
        await loadBrandsForManagement();
      }
    } catch (error) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: error.message,
        confirmButtonColor: '#e74c3c'
      });
    }
  });
}

// Edit brand
window.editBrand = async (id) => {
  try {
    const { data, error } = await supabase
      .from("brands")
      .select("*")
      .eq("id", id)
      .single();
    if (error) throw error;
    
    editingBrandId = id;
    document.getElementById("brandModalTitle").textContent = "Edit Brand";

    brandForm.name.value = data.name || "";
    brandForm.slug.value = data.slug || "";
    brandForm.description.value = data.description || "";
    brandForm.logo_url.value = data.logo_url || "";
    brandForm.is_active.checked = data.is_active !== false;

    switchBrandTab('add');
    brandModal.style.display = "flex";
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error Loading Brand',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// Delete brand
window.deleteBrand = async (id) => {
  const result = await Swal.fire({
    title: 'Are you sure?',
    text: "You want to delete this brand? Products using this brand will have brand_id set to NULL.",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#e74c3c',
    cancelButtonColor: '#95a5a6',
    confirmButtonText: 'Yes, delete it!',
    cancelButtonText: 'Cancel'
  });
  
  if (!result.isConfirmed) return;
  
  try {
    const brandId = parseInt(id);
    console.log('Deleting brand, ID:', brandId);
    
    const { error, data } = await supabase
      .from("brands")
      .delete()
      .eq("id", brandId)
      .select();
    
    if (error) {
      console.error('Delete error:', error);
      throw error;
    }
    
    console.log('Brand deleted successfully:', data);
    await loadBrandsForDropdown(); // Refresh dropdown
    await loadBrandsForManagement(); // Refresh list
    Swal.fire({
      icon: 'success',
      title: 'Deleted!',
      text: 'Brand has been deleted successfully.',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    console.error('Error deleting brand:', error);
    Swal.fire({
      icon: 'error',
      title: 'Error Deleting Brand',
      html: `Error: ${error.message}<br><br><small>This might be due to Row Level Security (RLS) policies. Make sure you have delete permissions for the brands table.</small>`,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// ========== SIZES MANAGEMENT (Integrated into Products) ==========

const sizeModal = document.getElementById("sizeModal");
const sizeForm = document.getElementById("sizeForm");
let editingSizeId = null;

// Size tab switching
window.switchSizeTab = (tab) => {
  const listTab = document.getElementById("sizeListTab");
  const addTab = document.getElementById("sizeAddTab");
  const listSection = document.getElementById("sizeListSection");
  const sizeForm = document.getElementById("sizeForm");
  
  if (tab === 'list') {
    listTab.classList.add("active");
    listTab.style.background = "#3498db";
    listTab.style.color = "white";
    addTab.classList.remove("active");
    addTab.style.background = "#95a5a6";
    addTab.style.color = "white";
    listSection.style.display = "block";
    sizeForm.style.display = "none";
    loadSizesForManagement();
  } else if (tab === 'add') {
    addTab.classList.add("active");
    addTab.style.background = "#3498db";
    addTab.style.color = "white";
    listTab.classList.remove("active");
    listTab.style.background = "#95a5a6";
    listTab.style.color = "white";
    listSection.style.display = "none";
    sizeForm.style.display = "block";
    editingSizeId = null;
    sizeForm.reset();
    document.getElementById("sizeModalTitle").textContent = "Add Size";
  }
};

// Open size management modal
const manageSizesBtn = document.getElementById("manageSizesBtn");
if (manageSizesBtn) {
  manageSizesBtn.addEventListener("click", async () => {
    editingSizeId = null;
    sizeForm.reset();
    switchSizeTab('list');
    sizeModal.style.display = "flex";
  });
}

// Close size modal
window.closeSizeModal = () => {
  sizeModal.style.display = "none";
  editingSizeId = null;
  sizeForm.reset();
};

if (sizeModal) {
  document.querySelectorAll("#sizeModal .close").forEach(btn => {
    btn.onclick = closeSizeModal;
  });
}

// Add/Edit size
if (sizeForm) {
  sizeForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const formData = new FormData(sizeForm);
    const sizeData = {
      name: formData.get("name"),
      display_name: formData.get("display_name") || null,
      size_type: formData.get("size_type") || "text",
      sort_order: parseInt(formData.get("sort_order")) || 0,
      is_active: formData.get("is_active") ? true : false
    };

    try {
      if (editingSizeId) {
        const { error } = await supabase
          .from("sizes")
          .update(sizeData)
          .eq("id", editingSizeId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("sizes")
          .insert([sizeData]);
        if (error) throw error;
      }
      
      closeSizeModal();
      Swal.fire({
        icon: 'success',
        title: 'Success!',
        text: editingSizeId ? 'Size updated successfully!' : 'Size added successfully!',
        timer: 2000,
        showConfirmButton: false
      });
      // Refresh list if in list view
      if (document.getElementById("sizeListSection") && document.getElementById("sizeListSection").style.display !== "none") {
        await loadSizesForManagement();
      }
    } catch (error) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: error.message,
        confirmButtonColor: '#e74c3c'
      });
    }
  });
}

// Edit size
window.editSize = async (id) => {
  try {
    const { data, error } = await supabase
      .from("sizes")
      .select("*")
      .eq("id", id)
      .single();
    if (error) throw error;
    
    editingSizeId = id;
    document.getElementById("sizeModalTitle").textContent = "Edit Size";

    sizeForm.name.value = data.name || "";
    sizeForm.display_name.value = data.display_name || "";
    sizeForm.size_type.value = data.size_type || "text";
    sizeForm.sort_order.value = data.sort_order || 0;
    sizeForm.is_active.checked = data.is_active !== false;

    switchSizeTab('add');
    sizeModal.style.display = "flex";
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error Loading Size',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// Delete size
window.deleteSize = async (id) => {
  const result = await Swal.fire({
    title: 'Are you sure?',
    text: "You want to delete this size? Product variants using this size will have size_id set to NULL.",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#e74c3c',
    cancelButtonColor: '#95a5a6',
    confirmButtonText: 'Yes, delete it!',
    cancelButtonText: 'Cancel'
  });
  
  if (!result.isConfirmed) return;
  
  try {
    const sizeId = parseInt(id);
    console.log('Deleting size, ID:', sizeId);
    
    const { error, data } = await supabase
      .from("sizes")
      .delete()
      .eq("id", sizeId)
      .select();
    
    if (error) {
      console.error('Delete error:', error);
      throw error;
    }
    
    console.log('Size deleted successfully:', data);
    await loadSizesForManagement(); // Refresh list
    Swal.fire({
      icon: 'success',
      title: 'Deleted!',
      text: 'Size has been deleted successfully.',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    console.error('Error deleting size:', error);
    Swal.fire({
      icon: 'error',
      title: 'Error Deleting Size',
      html: `Error: ${error.message}<br><br><small>This might be due to Row Level Security (RLS) policies. Make sure you have delete permissions for the sizes table.</small>`,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// ========== COLORS MANAGEMENT (Integrated into Products) ==========

const colorModal = document.getElementById("colorModal");
const colorForm = document.getElementById("colorForm");
let editingColorId = null;

// Color tab switching
window.switchColorTab = (tab) => {
  const listTab = document.getElementById("colorListTab");
  const addTab = document.getElementById("colorAddTab");
  const listSection = document.getElementById("colorListSection");
  const colorForm = document.getElementById("colorForm");
  
  if (tab === 'list') {
    listTab.classList.add("active");
    listTab.style.background = "#3498db";
    listTab.style.color = "white";
    addTab.classList.remove("active");
    addTab.style.background = "#95a5a6";
    addTab.style.color = "white";
    listSection.style.display = "block";
    colorForm.style.display = "none";
    loadColorsForManagement();
  } else if (tab === 'add') {
    addTab.classList.add("active");
    addTab.style.background = "#3498db";
    addTab.style.color = "white";
    listTab.classList.remove("active");
    listTab.style.background = "#95a5a6";
    listTab.style.color = "white";
    listSection.style.display = "none";
    colorForm.style.display = "block";
    editingColorId = null;
    colorForm.reset();
    document.getElementById("colorModalTitle").textContent = "Add Color";
  }
};

// Open color management modal
const manageColorsBtn = document.getElementById("manageColorsBtn");
if (manageColorsBtn) {
  manageColorsBtn.addEventListener("click", async () => {
    editingColorId = null;
    colorForm.reset();
    switchColorTab('list');
    colorModal.style.display = "flex";
  });
}

// Close color modal
window.closeColorModal = () => {
  colorModal.style.display = "none";
  editingColorId = null;
  colorForm.reset();
};

if (colorModal) {
  document.querySelectorAll("#colorModal .close").forEach(btn => {
    btn.onclick = closeColorModal;
  });
}

// Add/Edit color
if (colorForm) {
  colorForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const formData = new FormData(colorForm);
    const colorData = {
      name: formData.get("name"),
      hex_code: formData.get("hex_code") || null,
      rgb_code: formData.get("rgb_code") || null,
      image_url: formData.get("image_url") || null,
      is_active: formData.get("is_active") ? true : false
    };

    try {
      if (editingColorId) {
        const { error } = await supabase
          .from("colors")
          .update(colorData)
          .eq("id", editingColorId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("colors")
          .insert([colorData]);
        if (error) throw error;
      }
      
      closeColorModal();
      Swal.fire({
        icon: 'success',
        title: 'Success!',
        text: editingColorId ? 'Color updated successfully!' : 'Color added successfully!',
        timer: 2000,
        showConfirmButton: false
      });
      // Refresh list if in list view
      if (document.getElementById("colorListSection") && document.getElementById("colorListSection").style.display !== "none") {
        await loadColorsForManagement();
      }
    } catch (error) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: error.message,
        confirmButtonColor: '#e74c3c'
      });
    }
  });
}

// Edit color
window.editColor = async (id) => {
  try {
    const { data, error } = await supabase
      .from("colors")
      .select("*")
      .eq("id", id)
      .single();
    if (error) throw error;
    
    editingColorId = id;
    document.getElementById("colorModalTitle").textContent = "Edit Color";

    colorForm.name.value = data.name || "";
    colorForm.hex_code.value = data.hex_code || "";
    colorForm.rgb_code.value = data.rgb_code || "";
    colorForm.image_url.value = data.image_url || "";
    colorForm.is_active.checked = data.is_active !== false;

    switchColorTab('add');
    colorModal.style.display = "flex";
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error Loading Color',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// Delete color
window.deleteColor = async (id) => {
  const result = await Swal.fire({
    title: 'Are you sure?',
    text: "You want to delete this color? Product variants using this color will have color_id set to NULL.",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#e74c3c',
    cancelButtonColor: '#95a5a6',
    confirmButtonText: 'Yes, delete it!',
    cancelButtonText: 'Cancel'
  });
  
  if (!result.isConfirmed) return;
  
  try {
    const colorId = parseInt(id);
    console.log('Deleting color, ID:', colorId);
    
    const { error, data } = await supabase
      .from("colors")
      .delete()
      .eq("id", colorId)
      .select();
    
    if (error) {
      console.error('Delete error:', error);
      throw error;
    }
    
    console.log('Color deleted successfully:', data);
    await loadColorsForManagement(); // Refresh list
    Swal.fire({
      icon: 'success',
      title: 'Deleted!',
      text: 'Color has been deleted successfully.',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    console.error('Error deleting color:', error);
    Swal.fire({
      icon: 'error',
      title: 'Error Deleting Color',
      html: `Error: ${error.message}<br><br><small>This might be due to Row Level Security (RLS) policies. Make sure you have delete permissions for the colors table.</small>`,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// ========== PRODUCT VARIANTS MANAGEMENT (Integrated into Products) ==========

const variantModal = document.getElementById("variantModal");
const variantForm = document.getElementById("variantForm");
let editingVariantId = null;
let currentProductIdForVariants = null;

// Load variants for a specific product
async function loadProductVariants(productId) {
  const variantsList = document.getElementById("productVariantsList");
  if (!variantsList) return;
  
  try {
    const { data: variants, error } = await supabase
      .from("product_variants")
      .select(`
        *,
        sizes:size_id (
          id,
          name,
          display_name
        ),
        colors:color_id (
          id,
          name,
          hex_code
        )
      `)
      .eq("product_id", productId)
      .order("created_at", { ascending: false });
    
    if (error) {
      variantsList.innerHTML = `<p class="error">Error loading variants: ${error.message}</p>`;
      return;
    }
    
    displayProductVariants(variants || [], variantsList);
  } catch (error) {
    variantsList.innerHTML = `<p class="error">Error loading variants: ${error.message}</p>`;
  }
}

function displayProductVariants(variants, container) {
  if (!variants || variants.length === 0) {
    container.innerHTML = `<p class="empty-state">No variants found for this product. Click "+ Add Variant" to create one.</p>`;
    return;
  }

  container.innerHTML = "";
  variants.forEach(variant => {
    const div = document.createElement("div");
    div.classList.add("card");
    div.style.marginBottom = "12px";
    
    const statusBadge = variant.is_active 
      ? '<span class="badge badge-success">Active</span>' 
      : '<span class="badge badge-danger">Inactive</span>';
    const defaultBadge = variant.is_default 
      ? '<span class="badge badge-warning">Default</span>' 
      : '';
    
    const sizeInfo = variant.sizes ? `${variant.sizes.name}${variant.sizes.display_name ? ` (${variant.sizes.display_name})` : ''}` : 'No Size';
    const colorInfo = variant.colors 
      ? `<span>${variant.colors.name}${variant.colors.hex_code ? ` <span style="display: inline-block; width: 16px; height: 16px; background-color: ${variant.colors.hex_code}; border: 1px solid #ddd; border-radius: 2px; vertical-align: middle;"></span>` : ''}</span>`
      : 'No Color';
    
    const variantPrice = variant.final_price || variant.price || 'N/A';
    const stockStatus = variant.stock > 0 
      ? `<span style="color: #27ae60; font-weight: 600;">In Stock (${variant.stock})</span>`
      : `<span style="color: #e74c3c; font-weight: 600;">Out of Stock</span>`;
    
    div.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: start;">
        <div style="flex: 1;">
          <div style="display: flex; gap: 8px; margin-bottom: 8px;">
            ${statusBadge}
            ${defaultBadge}
          </div>
          <p><strong>SKU:</strong> ${variant.sku || 'N/A'}</p>
          <p><strong>Size:</strong> ${sizeInfo} | <strong>Color:</strong> ${colorInfo}</p>
          <p><strong>Price:</strong> Rs ${typeof variantPrice === 'number' ? variantPrice.toFixed(2) : variantPrice} ${variant.discount_percent > 0 ? `(${variant.discount_percent}% off)` : ''}</p>
          <p><strong>Stock:</strong> ${stockStatus}</p>
        </div>
        <div style="display: flex; gap: 8px;">
          <button class="btn-edit" onclick="editVariant(${variant.id})">Edit</button>
          <button class="btn-delete" onclick="deleteVariant(${variant.id})">Delete</button>
        </div>
      </div>
    `;
    container.appendChild(div);
  });
}

// Load dropdowns for variant form
async function loadVariantDropdowns() {
  try {
    const [productsResult, sizesResult, colorsResult] = await Promise.all([
      supabase.from("products").select("id, name").order("name"),
      supabase.from("sizes").select("id, name, display_name").eq("is_active", true).order("sort_order"),
      supabase.from("colors").select("id, name").eq("is_active", true).order("name")
    ]);
    
    const productSelect = document.getElementById("variantProductSelect");
    const sizeSelect = document.getElementById("variantSizeSelect");
    const colorSelect = document.getElementById("variantColorSelect");
    
    if (productSelect) {
      productSelect.innerHTML = '<option value="">Select Product</option>';
      if (productsResult.data) {
        productsResult.data.forEach(product => {
          const option = document.createElement("option");
          option.value = product.id;
          option.textContent = product.name;
          productSelect.appendChild(option);
        });
      }
    }
    
    if (sizeSelect) {
      sizeSelect.innerHTML = '<option value="">No Size (Optional)</option>';
      if (sizesResult.data) {
        sizesResult.data.forEach(size => {
          const option = document.createElement("option");
          option.value = size.id;
          option.textContent = `${size.name}${size.display_name ? ` (${size.display_name})` : ''}`;
          sizeSelect.appendChild(option);
        });
      }
    }
    
    if (colorSelect) {
      colorSelect.innerHTML = '<option value="">No Color (Optional)</option>';
      if (colorsResult.data) {
        colorsResult.data.forEach(color => {
          const option = document.createElement("option");
          option.value = color.id;
          option.textContent = color.name;
          colorSelect.appendChild(option);
        });
      }
    }
  } catch (error) {
    console.error("Error loading variant dropdowns:", error);
  }
}

// Open variant modal from product variants tab
document.addEventListener("click", async (e) => {
  if (e.target && e.target.id === "addVariantBtn") {
    if (!editingProductId) {
      Swal.fire({
        icon: 'warning',
        title: 'Save Product First',
        text: 'Please save the product before adding variants.',
        confirmButtonColor: '#f39c12'
      });
      return;
    }
    
    editingVariantId = null;
    currentProductIdForVariants = editingProductId;
    variantForm.reset();
    document.getElementById("variantProductSelect").value = editingProductId;
    document.getElementById("variantModalTitle").textContent = "Add Product Variant";
    await loadVariantDropdowns();
    variantModal.style.display = "flex";
  }
});

// Close variant modal
window.closeVariantModal = () => {
  variantModal.style.display = "none";
  editingVariantId = null;
  variantForm.reset();
};

if (variantModal) {
  document.querySelectorAll("#variantModal .close").forEach(btn => {
    btn.onclick = closeVariantModal;
  });
}

// Add/Edit variant
if (variantForm) {
  variantForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const formData = new FormData(variantForm);
    
    // Use current product ID if editing product, otherwise use form value
    const productId = currentProductIdForVariants || parseInt(formData.get("product_id"));
    
    if (!productId) {
      Swal.fire({
        icon: 'warning',
        title: 'Product Required',
        text: 'Please select a product for this variant.',
        confirmButtonColor: '#f39c12'
      });
      return;
    }
    
    const variantData = {
      product_id: productId,
      size_id: formData.get("size_id") ? parseInt(formData.get("size_id")) : null,
      color_id: formData.get("color_id") ? parseInt(formData.get("color_id")) : null,
      sku: formData.get("sku") || null,
      stock: parseInt(formData.get("stock")) || 0,
      price: formData.get("price") ? parseFloat(formData.get("price")) : null,
      discount_percent: parseFloat(formData.get("discount_percent")) || 0,
      image_url: formData.get("image_url") || null,
      is_default: formData.get("is_default") ? true : false,
      is_active: formData.get("is_active") ? true : false
    };

    try {
      if (editingVariantId) {
        const { error } = await supabase
          .from("product_variants")
          .update(variantData)
          .eq("id", editingVariantId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("product_variants")
          .insert([variantData]);
        if (error) throw error;
      }
      
      closeVariantModal();
      // Reload variants if we're in product edit mode
      if (editingProductId) {
        await loadProductVariants(editingProductId);
      }
      Swal.fire({
        icon: 'success',
        title: 'Success!',
        text: editingVariantId ? 'Variant updated successfully!' : 'Variant added successfully!',
        timer: 2000,
        showConfirmButton: false
      });
    } catch (error) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: error.message,
        confirmButtonColor: '#e74c3c'
      });
    }
  });
}

// Edit variant
window.editVariant = async (id) => {
  try {
    const { data, error } = await supabase
      .from("product_variants")
      .select("*")
      .eq("id", id)
      .single();
    if (error) throw error;
    
    editingVariantId = id;
    currentProductIdForVariants = data.product_id;
    document.getElementById("variantModalTitle").textContent = "Edit Product Variant";
    
    await loadVariantDropdowns();

    variantForm.product_id.value = data.product_id || "";
    variantForm.size_id.value = data.size_id || "";
    variantForm.color_id.value = data.color_id || "";
    variantForm.sku.value = data.sku || "";
    variantForm.stock.value = data.stock || 0;
    variantForm.price.value = data.price || "";
    variantForm.discount_percent.value = data.discount_percent || 0;
    variantForm.image_url.value = data.image_url || "";
    variantForm.is_default.checked = data.is_default || false;
    variantForm.is_active.checked = data.is_active !== false;

    variantModal.style.display = "flex";
  } catch (error) {
    Swal.fire({
      icon: 'error',
      title: 'Error Loading Variant',
      text: error.message,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// Delete variant
window.deleteVariant = async (id) => {
  const result = await Swal.fire({
    title: 'Are you sure?',
    text: "You want to delete this product variant?",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#e74c3c',
    cancelButtonColor: '#95a5a6',
    confirmButtonText: 'Yes, delete it!',
    cancelButtonText: 'Cancel'
  });
  
  if (!result.isConfirmed) return;
  
  try {
    const variantId = parseInt(id);
    console.log('Deleting variant, ID:', variantId);
    
    const { error, data } = await supabase
      .from("product_variants")
      .delete()
      .eq("id", variantId)
      .select();
    
    if (error) {
      console.error('Delete error:', error);
      throw error;
    }
    
    console.log('Variant deleted successfully:', data);
    if (editingProductId) {
      await loadProductVariants(editingProductId);
    }
    Swal.fire({
      icon: 'success',
      title: 'Deleted!',
      text: 'Variant has been deleted successfully.',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (error) {
    console.error('Error deleting variant:', error);
    Swal.fire({
      icon: 'error',
      title: 'Error Deleting Variant',
      html: `Error: ${error.message}<br><br><small>This might be due to Row Level Security (RLS) policies. Make sure you have delete permissions for the product_variants table.</small>`,
      confirmButtonColor: '#e74c3c'
    });
  }
};

// Note: Cart items should only be saved for logged-in users
// If a user is not logged in, cart items should be stored in localStorage/sessionStorage
// and not saved to the user_cart table until they log in.

// Initialize: Show users section by default if sidebar hasn't loaded it yet
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      if (!document.querySelector(".section.active")) {
        showSection("users");
      }
    }, 200);
  });
} else {
  setTimeout(() => {
    if (!document.querySelector(".section.active")) {
      showSection("users");
    }
  }, 200);
}
