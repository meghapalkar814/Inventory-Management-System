import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, LogOut, UserMinus, X } from "lucide-react";
import api from "./api";
import PublicSite from "./components/PublicSite";
import "./App.css";

const ACCOUNTS = {
  admin: {
    name: "Megha Palkar",
    email: "admin@inventory.com",
    role: "admin",
    initials: "PS",
  },
  user: {
    name: "Aarav Mehta",
    email: "user@inventory.com",
    role: "user",
    initials: "AM",
  },
};

const DEFAULT_STOCK = [
  {
    id: 1,
    ownerId: "aarav",
    owner: "Aarav Mehta",
    product: "Wireless Keyboard",
    sku: "KEY-1048",
    category: "Accessories",
    have: 8,
    required: 20,
    warehouse: 64,
    color: "#2563eb",
    updated: "Today",
  },
  {
    id: 2,
    ownerId: "aarav",
    owner: "Aarav Mehta",
    product: "USB-C Adapters",
    sku: "USB-2251",
    category: "Electronics",
    have: 32,
    required: 30,
    warehouse: 120,
    color: "#2563eb",
    updated: "Today",
  },
  {
    id: 3,
    ownerId: "aarav",
    owner: "Aarav Mehta",
    product: "Packing Boxes",
    sku: "BOX-3014",
    category: "Packaging",
    have: 15,
    required: 50,
    warehouse: 210,
    color: "#f97316",
    updated: "Yesterday",
  },
  {
    id: 4,
    ownerId: "zoya",
    owner: "Zoya Khan",
    product: "Barcode Labels",
    sku: "LAB-5049",
    category: "Packaging",
    have: 10,
    required: 40,
    warehouse: 85,
    color: "#ec4899",
    updated: "Today",
  },
  {
    id: 5,
    ownerId: "rohan",
    owner: "Rohan Das",
    product: "Monitor Stands",
    sku: "MON-7120",
    category: "Furniture",
    have: 18,
    required: 18,
    warehouse: 35,
    color: "#14b8a6",
    updated: "Yesterday",
  },
];

const colors = ["#2563eb", "#2878c7", "#60a5fa", "#14b8a6", "#f59e0b"];
const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
const normalizeInventoryCategory = (category) => {
  const normalized = typeof category === "string" ? category.trim() : "";
  if (/^(electric|electronic|electronics)$/i.test(normalized)) {
    return "Electronics";
  }
  return normalized || "Uncategorized";
};

const needed = (stock) => Math.max(stock.required - stock.have, 0);

const getUnseenStockRequestUserEmails = (notifications) => [
  ...new Set(
    notifications
      .filter(
        (notification) =>
          notification.type === "stock-request" &&
          !notification.read &&
          typeof notification.userEmail === "string" &&
          notification.userEmail.trim()
      )
      .map((notification) => notification.userEmail.trim().toLowerCase())
  ),
];

const progress = (stock) =>
  Math.min(Math.round((stock.have / stock.required) * 100), 100);

function getGreeting(date = new Date()) {
  const hour = date.getHours();

  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatLoginTime(date) {
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function useStoredState(key, defaultValue) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved ? JSON.parse(saved) : defaultValue;
    } catch {
      return defaultValue;
    }
  });

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue];
}

function Logo() {
  return (
    <div className="brand">
      <div className="brand-mark">I</div>
      <div>
        <strong>StockFlow</strong>
        <span>INVENTORY HUB</span>
      </div>
    </div>
  );
}

function Avatar({ initials, small = false }) {
  return <div className={`avatar ${small ? "avatar-small" : ""}`}>{initials}</div>;
}

function Toast({ message, type, onClose }) {
  if (!message) return null;
  const Icon = type === "error" ? AlertCircle : CheckCircle2;

  return (
    <div className={`toast-popup toast-popup-${type}`} role={type === "error" ? "alert" : "status"}>
      <span className="toast-popup-icon" aria-hidden="true">
        <Icon size={19} />
      </span>
      <div className="toast-popup-copy">
        <strong>{type === "error" ? "Unable to complete" : "Success"}</strong>
        <span>{message}</span>
      </div>
      <button className="toast-popup-close" type="button" onClick={onClose} aria-label="Dismiss notification">
        <X size={16} />
      </button>
    </div>
  );
}
function LoginPage({ onLogin, initialMode = "signin", onBack }) {
  const [mode, setMode] = useState(initialMode);

  const [role, setRole] = useState("admin");

  const [email, setEmail] = useState(ACCOUNTS.admin.email);
  const [password, setPassword] = useState("");

  const [name, setName] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const chooseRole = (newRole) => {
    setRole(newRole);
    setEmail(ACCOUNTS[newRole].email);
    setPassword("");
    setError("");
    setSuccess("");
  };

  const changeMode = (newMode) => {
    setMode(newMode);
    setError("");
    setSuccess("");

    if (newMode === "signin") {
      setName("");
      setConfirmPassword("");
      setPassword("");
      setEmail(ACCOUNTS[role].email);
    } else {
      setName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
    }
  };

  /* =========================
     SIGN IN
  ========================= */

  const handleSignIn = async (event) => {
  event.preventDefault();

  setError("");
  setSuccess("");

  const emailValue = email.trim().toLowerCase();
  const passwordValue = password.trim();
  localStorage.removeItem("inventory_token");

  try {
    const response = await fetch(
      "http://localhost:5000/api/users/login",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: emailValue,
          password: passwordValue,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      setError(
        data.message ||
          "Incorrect login details. Please check your email and password."
      );
      return;
    }

    const loggedInUser = data.user;

    if (loggedInUser.role !== role) {
      setError(`This account does not have ${role} access.`);
      return;
    }

    localStorage.setItem("inventory_token", data.token);

    const initials = loggedInUser.name
      .split(" ")
      .map((word) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    onLogin({
      id: loggedInUser.id,
      name: loggedInUser.name,
      email: loggedInUser.email,
      role: loggedInUser.role,
      initials: initials,
      status: "active",
    });

  } catch (loginError) {
    console.error("Login error:", loginError);

    setError(
      "Cannot connect to server. Please make sure the backend server is running."
    );
  }
};

  /* =========================
     SIGN UP
  ========================= */

  const handleSignUp = async (event) => {
  event.preventDefault();

  setError("");
  setSuccess("");

  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanName || !cleanEmail || !password || !confirmPassword) {
    setError("Please fill in all fields.");
    return;
  }

  if (password.length < 6) {
    setError("Password must contain at least 6 characters.");
    return;
  }

  if (password !== confirmPassword) {
    setError("Passwords do not match.");
    return;
  }

  try {
    // Send new user to MongoDB
    const response = await fetch(
      "http://localhost:5000/api/users/register",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          password: password,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      setError(data.message || "Registration failed.");
      return;
    }

    // Registration successful
    setName("");
    setEmail("");
    setPassword("");
    setConfirmPassword("");

    setSuccess(
      "Registration successful! You can now sign in."
    );

    // Switch to Sign In
    setTimeout(() => {
      setMode("signin");
      setSuccess("");
      setEmail(cleanEmail);
      setRole("user");
    }, 1500);

  } catch (error) {
    console.error("Registration error:", error);

    setError(
      "Cannot connect to server. Please make sure the server is running."
    );
  }
};
  return (
    <main className="login-page">

      {/* =========================
          LEFT VISUAL SECTION
      ========================= */}

      <section className="login-visual">
        <Logo />

        <div className="login-copy">
          <span className="pill">
            SMART INVENTORY CONTROL
          </span>

          <h1>
            Everything in stock.
            <br />
            <em>Always in view.</em>
          </h1>

          <p>
            Track products, see shortages early, and give
            every team member a clear view of their stock.
          </p>
        </div>

        <div className="warehouse-art">
          <div className="art-glow art-glow-one" />
          <div className="art-glow art-glow-two" />

          <div className="shelf shelf-one">
            <span>▣</span>
            <span>▤</span>
            <span>▥</span>
            <span>▦</span>
          </div>

          <div className="shelf shelf-two">
            <span>▥</span>
            <span>▣</span>
            <span>▤</span>
            <span>▦</span>
          </div>

          <div className="scanner-card">
            <span className="scanner-icon">⌁</span>

            <div>
              <small>Warehouse status</small>
              <strong>96% organized</strong>
            </div>
          </div>
        </div>
      </section>


      {/* =========================
          RIGHT FORM SECTION
      ========================= */}

      <section className="login-form-area">

        <div className="login-form-wrap">

          {onBack && mode === "signup" && (
            <button
              className="public-auth-back"
              type="button"
              onClick={() => {
                changeMode("signin");
                onBack();
              }}
            >
              <ArrowLeft size={15} /> Back to sign in
            </button>
          )}

          <div className="mobile-logo">
            <Logo />
          </div>


          {/* =========================
              SIGN IN / SIGN UP TABS
          ========================= */}

          <div className="auth-tabs">

            <button
              type="button"
              className={
                mode === "signin"
                  ? "auth-tab active"
                  : "auth-tab"
              }
              onClick={() => changeMode("signin")}
            >
              Sign In
            </button>

            <button
              type="button"
              className={
                mode === "signup"
                  ? "auth-tab active"
                  : "auth-tab"
              }
              onClick={() => changeMode("signup")}
            >
              Sign Up
            </button>

          </div>


          {/* =========================
              SIGN IN
          ========================= */}

          {mode === "signin" && (
            <>
              <p className="section-label">
                SECURE ACCESS
              </p>

              <h2>Welcome back</h2>

              <p className="subtext">
                Choose your workspace and sign in.
              </p>


              {/* ROLE SWITCH */}

              <div className="role-switch">

                <button
                  type="button"
                  className={
                    role === "admin"
                      ? "selected"
                      : ""
                  }
                  onClick={() =>
                    chooseRole("admin")
                  }
                >
                  ✦ Admin
                </button>

                <button
                  type="button"
                  className={
                    role === "user"
                      ? "selected"
                      : ""
                  }
                  onClick={() =>
                    chooseRole("user")
                  }
                >
                  ◉ User
                </button>

              </div>


              <form onSubmit={handleSignIn}>

                <label>Email address</label>

                <input
                  type="email"
                  value={email}
                  onChange={(event) =>
                    setEmail(event.target.value)
                  }
                  required
                />


                <label>Password</label>

                <div className="password-input-wrapper">

                  <input
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    value={password}
                    onChange={(event) =>
                      setPassword(event.target.value)
                    }
                    placeholder="Enter password"
                    required
                  />

                  <button
                    type="button"
                    className="password-eye"
                    onClick={() =>
                      setShowPassword(
                        !showPassword
                      )
                    }
                  >
                    {showPassword ? "🙈" : "👁"}
                  </button>

                </div>


                {error && (
                  <p className="login-error">
                    {error}
                  </p>
                )}


                <button
                  className="sign-in-button"
                  type="submit"
                >
                  Continue to dashboard
                  <span>→</span>
                </button>

              </form>


              <div className="auth-switch-text">
                New user?

                <button
                  type="button"
                  onClick={() =>
                    changeMode("signup")
                  }
                >
                  Create an account
                </button>
              </div>


              <div className="demo-box">

                <strong>
                  Sign-in details
                </strong>

                <p>
                  Use the email and password for your account. Access is
                  verified by the server.
                </p>

              </div>
            </>
          )}


          {/* =========================
              SIGN UP
          ========================= */}

          {mode === "signup" && (
            <>
              <p className="section-label">
                NEW USER
              </p>

              <h2>Create an account</h2>

              <p className="subtext">
                Register to access the Inventory
                Management System.
              </p>


              <form onSubmit={handleSignUp}>

                <label>Full name</label>

                <input
                  type="text"
                  value={name}
                  onChange={(event) =>
                    setName(event.target.value)
                  }
                  placeholder="Enter your full name"
                  required
                />


                <label>Email address</label>

                <input
                  type="email"
                  value={email}
                  onChange={(event) =>
                    setEmail(event.target.value)
                  }
                  placeholder="Enter your email"
                  required
                />


                <label>Password</label>

                <div className="password-input-wrapper">

                  <input
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    value={password}
                    onChange={(event) =>
                      setPassword(event.target.value)
                    }
                    placeholder="Minimum 6 characters"
                    required
                  />

                  <button
                    type="button"
                    className="password-eye"
                    onClick={() =>
                      setShowPassword(
                        !showPassword
                      )
                    }
                  >
                    {showPassword ? "🙈" : "👁"}
                  </button>

                </div>


                <label>Confirm password</label>

                <div className="password-input-wrapper">

                  <input
                    type={
                      showConfirmPassword
                        ? "text"
                        : "password"
                    }
                    value={confirmPassword}
                    onChange={(event) =>
                      setConfirmPassword(
                        event.target.value
                      )
                    }
                    placeholder="Re-enter your password"
                    required
                  />

                  <button
                    type="button"
                    className="password-eye"
                    onClick={() =>
                      setShowConfirmPassword(
                        !showConfirmPassword
                      )
                    }
                  >
                    {showConfirmPassword
                      ? "🙈"
                      : "👁"}
                  </button>

                </div>


                {error && (
                  <p className="login-error">
                    {error}
                  </p>
                )}

                {success && (
                  <p className="login-success">
                    {success}
                  </p>
                )}


                <button
                  className="sign-in-button"
                  type="submit"
                >
                  Create account
                  <span>→</span>
                </button>

              </form>


              <div className="auth-switch-text">

                Already have an account?

                <button
                  type="button"
                  onClick={() =>
                    changeMode("signin")
                  }
                >
                  Sign in
                </button>

              </div>

            </>
          )}

        </div>

      </section>

    </main>
  );
}

function Sidebar({ user, activePage, onNavigate, onLogout, unreadNotificationCount }) {
 const menu = [
  ["overview", "▦", "Overview"],
  ["inventory", "▤", "Inventory"],
  ...(user.role === "admin"
    ? [["stock-requests", "↗", "Stock Requests"]]
    : [
        ["warehouse", "▣", "Warehouse"],
        ["requests", "◷", "My Requests"],
      ]),
  ["analytics", "◫", "Analytics"],
  ["reports", "◈", "Reports"],

  ...(user.role === "admin"
    ? [
        ["users", "♙", "Active Users"],
        ["remove-users", <UserMinus size={17} aria-hidden="true" />, "Remove Users"],
        ["notifications", "◌", "Notifications"],
      ]
    : [["notifications", "◌", "Notifications"]]),
  ["profile", "◉", "My Profile"],
];

  return (
    <aside className="sidebar">
      <Logo />

      <p className="menu-heading">WORKSPACE</p>

      <nav>
        {menu.map(([id, icon, label]) => (
          <button
            className={`nav-link ${activePage === id ? "active" : ""}`}
            key={id}
            onClick={() => onNavigate(id)}
          >
            <span>{icon}</span>
            <span className="nav-link-label">{label}</span>
            {id === "notifications" && unreadNotificationCount > 0 && (
              <span
                className="notification-unread-badge"
                aria-label={`${unreadNotificationCount} unread notifications`}
              >
                {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="sidebar-upgrade">
        <span>✦</span>
        <strong>Stock tip</strong>
        <p>Review products marked low-stock before placing your next order.</p>
      </div>

      <div className="sidebar-user">
        <Avatar initials={user.initials} small />
        <div>
          <strong>{user.name}</strong>
          <span>{user.role}</span>
        </div>
        <button onClick={onLogout} title="Log out">↪</button>
      </div>
    </aside>
  );
}

function Header({ user, title, subtitle, onLogout, onAddProduct }) {
  return (
    <header className="top-header">
      <div>
        <p className="section-label">
          {user.role === "admin" ? "ADMIN WORKSPACE" : "PERSONAL WORKSPACE"}
        </p>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>

      <div className="header-actions">
        {user.role === "admin" && (
          <button className="header-main-action" onClick={onAddProduct}>
            + Add product
          </button>
        )}

        <div className="header-profile">
          <Avatar initials={user.initials} small />
          <div>
            <strong>{user.name}</strong>
            <span>{user.role}</span>
          </div>
        </div>

        <button className="header-logout" onClick={onLogout}>
          <LogOut size={15} aria-hidden="true" />
          Logout
        </button>
      </div>
    </header>
  );
}

function StatCard({ icon, title, value, note, color }) {
  return (
    <article className="stat-card">
      <div className="stat-icon" style={{ background: color }}>{icon}</div>
      <div>
        <p>{title}</p>
        <h3>{value}</h3>
        <span>{note}</span>
      </div>
    </article>
  );
}

function ProfilePage({ user }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const changePassword = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword.length < 6) {
      setError("New password must contain at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.patch("/users/me/password", {
        currentPassword,
        newPassword,
      });
      setSuccess(data.message || "Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (changeError) {
      setError(
        changeError.response?.data?.message ||
          "Unable to update your password. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="profile-page">
      <article className="profile-identity-card">
        <div className="profile-cover">
          <span className="profile-cover-orb profile-cover-orb-one" />
          <span className="profile-cover-orb profile-cover-orb-two" />
          <div className="profile-avatar"><Avatar initials={user.initials} /></div>
        </div>
        <div className="profile-identity-copy">
          <p className="section-label">ACCOUNT PROFILE</p>
          <h2>{user.name}</h2>
          <span className={`profile-role profile-role-${user.role}`}>{user.role} account</span>
        </div>
        <div className="profile-email">
          <span className="profile-detail-icon" aria-hidden="true">✉</span>
          <div>
            <small>Login email</small>
            <strong>{user.email}</strong>
          </div>
          <span className="profile-verified">Account email</span>
        </div>
      </article>

      <article className="profile-security-card">
        <div className="profile-security-heading">
          <div className="profile-security-icon" aria-hidden="true">⌑</div>
          <div>
            <p className="section-label">SECURITY</p>
            <h3>Change your password</h3>
            <p>Your password is securely protected and cannot be viewed. You can update it here.</p>
          </div>
        </div>

        <form className="profile-password-form" onSubmit={changePassword}>
          <label>
            Current password
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
            />
          </label>
          <div className="profile-password-row">
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                minLength={6}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
              />
            </label>
            <label>
              Confirm new password
              <input
                type="password"
                autoComplete="new-password"
                minLength={6}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
              />
            </label>
          </div>
          {error && <p className="profile-form-message error" role="alert">{error}</p>}
          {success && <p className="profile-form-message success" role="status">{success}</p>}
          <button className="profile-save-button" type="submit" disabled={saving}>
            {saving ? "Updating password..." : "Update password"}
          </button>
        </form>
      </article>
    </section>
  );
}

function ProductModal({ product, onClose, onSave }) {
  const blankProduct = {
    product: "",
    category: "Accessories",
    have: 0,
    required: 0,
    warehouse: 0,
    price: 0,
  };

  const [form, setForm] = useState(product || blankProduct);
  const [saving, setSaving] = useState(false);

  const update = (field, value) => {
    setForm({ ...form, [field]: value });
  };

  const submit = async (event) => {
    event.preventDefault();

    setSaving(true);
    try {
      const saved = await onSave({
        ...form,
        have: Number(form.have),
        required: Number(form.required),
        warehouse: Number(form.warehouse),
        price: Number(form.price),
      });

      if (saved) {
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <form className="product-modal" onSubmit={submit}>
        <div className="modal-title">
          <div>
            <p className="section-label">
              {product ? "UPDATE PRODUCT" : "NEW PRODUCT"}
            </p>
            <h2>{product ? "Edit product" : "Add a product"}</h2>
          </div>

          <button type="button" className="close-button" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="form-grid">
          <label>
            Product name
            <input
              value={form.product}
              onChange={(event) => update("product", event.target.value)}
              required
            />
          </label>

          {product && (
            <label>
              SKU code
              <input
                value={form.sku}
                onChange={(event) => update("sku", event.target.value)}
                required
              />
            </label>
          )}

          <label>
            Category
            <select
              value={form.category}
              onChange={(event) => update("category", event.target.value)}
            >
              <option>Accessories</option>
              <option>Electronics</option>
              <option>Packaging</option>
              <option>Furniture</option>
              <option>Office supplies</option>
            </select>
          </label>

          <label>
            Quantity user has
            <input
              type="number"
              min="0"
              value={form.have}
              onChange={(event) => update("have", event.target.value)}
              required
            />
          </label>

          <label>
            Required quantity
            <input
              type="number"
              min="1"
              value={form.required}
              onChange={(event) => update("required", event.target.value)}
              required
            />
          </label>

          <label className="full-form-width">
            Available in warehouse
            <input
              type="number"
              min="0"
              value={form.warehouse}
              onChange={(event) => update("warehouse", event.target.value)}
              required
            />
          </label>

          <label className="full-form-width">
            Unit price (INR)
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.price ?? 0}
              onChange={(event) => update("price", event.target.value)}
              required
            />
          </label>
        </div>

        <div className="modal-actions">
          <button type="button" className="cancel-button" onClick={onClose}>
            Cancel
          </button>
          <button className="save-button" type="submit" disabled={saving}>
            {saving ? "Adding..." : product ? "Save changes" : "Add product"}
          </button>
        </div>
      </form>
    </div>
  );
}

function StockMovementChart({ onAnalytics }) {
  const [period, setPeriod] = useState("week");

  const movementData = {
    week: {
      title: "Weekly stock movement",
      subtitle: "Last 7 days",
      labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      values: [32, 50, 45, 75, 60, 88, 78],
    },
    month: {
      title: "Monthly stock movement",
      subtitle: "Last 6 months",
      labels: ["Apr", "May", "Jun", "Jul", "Aug", "Sep"],
      values: [120, 165, 142, 210, 190, 245],
    },
    year: {
      title: "Yearly stock movement",
      subtitle: "January to December",
      labels: [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
      ],
      values: [180, 230, 195, 290, 250, 350, 310, 405, 370, 460, 420, 510],
    },
  };

  const data = movementData[period];
  const maximum = Math.max(...data.values);

  const points = data.values
    .map((value, index) => {
      const x = (index / (data.values.length - 1)) * 100;
      const y = 92 - (value / maximum) * 67;
      return `${x},${y}`;
    })
    .join(" ");

  const areaPoints = `0,100 ${points} 100,100`;

  return (
    <article className="chart-card">
      <div className="card-title-row movement-header">
        <div>
          <p className="section-label">OVERVIEW</p>
          <h3>{data.title}</h3>
          <span className="movement-subtitle">{data.subtitle}</span>
        </div>

        <div className="movement-actions">
          <div className="movement-tabs">
            {["week", "month", "year"].map((item) => (
              <button
                type="button"
                key={item}
                className={period === item ? "movement-tab active-tab" : "movement-tab"}
                onClick={() => setPeriod(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <button className="soft-button analytics-link" onClick={onAnalytics}>
            Analytics →
          </button>
        </div>
      </div>

      <div className="trend-chart">
        <div className="chart-y-labels">
          <span>{maximum}</span>
          <span>{Math.round(maximum * 0.75)}</span>
          <span>{Math.round(maximum * 0.5)}</span>
          <span>{Math.round(maximum * 0.25)}</span>
        </div>

        <div className="chart-plot">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id="movementArea" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            <polygon points={areaPoints} fill="url(#movementArea)" />

            <polyline
              points={points}
              fill="none"
              stroke="#2563eb"
              strokeWidth="2.4"
              vectorEffect="non-scaling-stroke"
            />

            {data.values.map((value, index) => {
              const x = (index / (data.values.length - 1)) * 100;
              const y = 92 - (value / maximum) * 67;

              return (
                <circle
                  key={index}
                  cx={x}
                  cy={y}
                  r="1.5"
                  fill="#ffffff"
                  stroke="#2563eb"
                  strokeWidth="1.3"
                />
              );
            })}
          </svg>

          <div className="movement-labels">
            {data.labels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}

function AdminOverview({
  stocks,
  warehouseProducts,
  users,
  teamStockTotals,
  unseenStockRequestUserEmails,
  recentLogins,
  onNavigate,
}) {
  const lowStock = stocks.filter((item) => needed(item) > 0);
  const unseenRequestEmails = new Set(
    unseenStockRequestUserEmails.map((email) => email.toLowerCase())
  );
  const unseenRequestUsers = users.filter((user) =>
    unseenRequestEmails.has(user.email.toLowerCase())
  ).length;
  const lowStockUsers = users.filter((user) => {
    const stockSummary = teamStockTotals.find(
      (entry) => String(entry.userId) === String(user._id)
    );
    return !stockSummary || Number(stockSummary.lowStockProductCount) > 0;
  }).length;
  const totalStockOnHand = stocks.reduce(
    (total, stock) => total + (Number(stock.have) || 0),
    0
  );
  const totalStockRequired = stocks.reduce(
    (total, stock) => total + (Number(stock.required) || 0),
    0
  );
  const warehouseProductCount = warehouseProducts.length;
  const stockHealth = totalStockRequired > 0
    ? Math.min(100, Math.round((totalStockOnHand / totalStockRequired) * 100))
    : 0;

  return (
    <div className="content-stack">
      <section className="stat-grid">
        <StatCard icon="◉" title="Active users" value={users.length} note="Registered user accounts" color="#ede9fe" />
        <StatCard icon="▦" title="Warehouse products" value={warehouseProductCount} note="Products in the warehouse catalog" color="#dbeafe" />
        <StatCard
          icon="!"
          title="Needs attention"
          value={lowStockUsers}
          note={`${lowStockUsers} users have low/no stock · ${unseenRequestUsers} users have unseen requests`}
          color="#ffedd5"
        />
        <StatCard icon="↗" title="Stock health" value={`${stockHealth}%`} note={`${totalStockOnHand} of ${totalStockRequired} required units on hand`} color="#ccfbf1" />
      </section>

      <section className="dashboard-grid">
        <StockMovementChart onAnalytics={() => onNavigate("analytics")} />

        <article className="category-card">
          <div className="card-title-row">
            <div>
              <p className="section-label">QUICK ACTION</p>
              <h3>Low stock items</h3>
            </div>
          </div>

          <div className="quick-stock-list">
            {lowStock.slice(0, 4).map((stock) => (
              <button
                className="quick-stock-item"
                key={stock.id}
                onClick={() => onNavigate("inventory")}
              >
                <span className="quick-item-icon" style={{ color: stock.color }}>
                  ▦
                </span>

                <div>
                  <strong>{stock.product}</strong>
                  <small>{needed(stock)} units needed</small>
                </div>

                <b>→</b>
              </button>
            ))}
          </div>
        </article>
      </section>

      <section className="table-card">
        <div className="card-title-row">
          <div>
            <p className="section-label">USER ACTIVITY</p>
            <h3>Recent logins (last hour)</h3>
          </div>

          <button className="view-button" onClick={() => onNavigate("reports")}>
            View reports →
          </button>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Last login</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {recentLogins.map((user) => {
                const initials = user.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join("")
                  .toUpperCase();
                const lastLogin = user.lastLogin
                  ? new Date(user.lastLogin).toLocaleString(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })
                  : "—";

                return (
                    <tr key={user._id}>
                      <td>
                        <div className="user-cell">
                          <Avatar initials={initials} small />
                          <div>
                            <strong>{user.name}</strong>
                            <span>{user.email}</span>
                          </div>
                        </div>
                      </td>

                      <td><span className="role-tag">User</span></td>
                      <td>{lastLogin}</td>

                      <td>
                        <span className={`status ${user.isActive ? "online" : "offline"}`}>
                          {user.isActive ? "Active" : "Signed out"}
                        </span>
                      </td>
                    </tr>
                );
              })}
              {!recentLogins.length && (
                <tr>
                    <td colSpan="4">No users have logged in during the past hour.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function StockTable({
  stocks,
  onEdit,
  onDelete,
  userMode = false,
  onRequest,
  requests = [],
  inventoryControl = false,
  warehouseProducts = [],
  onToggleOutOfStock,
  selectedUserId = "",
  assignments = [],
  pendingQuantities = {},
  assignmentsLoading = false,
  onChangePendingQuantity,
  onCommitAssignment,
  assignmentError = "",
  adjustingProductId = "",
}) {
  const [updatingStockStatusId, setUpdatingStockStatusId] = useState("");

  const handleOutOfStockToggle = async (product) => {
    setUpdatingStockStatusId(product._id);
    try {
      await onToggleOutOfStock(product);
    } finally {
      setUpdatingStockStatusId("");
    }
  };

  return (
    <div className={`table-scroll${inventoryControl ? " inventory-control-table" : ""}`}>
      <table>
        <thead>
          <tr>
            <th>Product</th>
            <th>Category</th>
            <th>Has</th>
            <th>Needs</th>
            <th>Warehouse</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          {stocks.map((stock) => {
            const warehouseProduct = inventoryControl
              ? warehouseProducts.find(
                  (product) =>
                    product._id === stock.id ||
                    (stock.sku && product.sku === stock.sku) ||
                    product.name === stock.product
                )
              : null;
            const assignedQuantity =
              assignments.find(
                (assignment) => assignment.productId === warehouseProduct?._id
              )?.quantity || 0;
            const displayedHave = inventoryControl
              ? pendingQuantities[warehouseProduct?._id] ?? assignedQuantity
              : stock.have;
            const displayedWarehouse = warehouseProduct?.quantity ?? stock.warehouse;
            const displayedNeeds = Math.max(stock.required - displayedHave, 0);
            const isOutOfStock =
              Boolean(warehouseProduct?.isOutOfStock) || displayedWarehouse <= 0;

            return (
            <tr key={stock.id}>
              <td>
                <strong>{stock.product}</strong>
                <span className="table-subtext">{stock.sku || "—"}</span>
              </td>

              <td><span className="category-tag">{stock.category}</span></td>
              <td>{displayedHave} units</td>

              <td className={displayedNeeds ? "danger-text" : "success-text"}>
                {displayedNeeds ? `${displayedNeeds} units` : "Complete"}
              </td>

              <td>{displayedWarehouse} units</td>

              <td>
                {userMode ? (
                  <button
                    className={requests.includes(stock.id) ? "requested-button" : "request-mini-button"}
                    disabled={needed(stock) === 0 || requests.includes(stock.id)}
                    onClick={() => onRequest(stock)}
                  >
                    {requests.includes(stock.id)
                      ? "Requested"
                      : needed(stock) === 0
                      ? "Complete"
                      : "Request"}
                  </button>
                ) : (
                  <div className="table-actions">
                    {inventoryControl && (
                      <button
                        type="button"
                        className={`stock-status-button${warehouseProduct?.isOutOfStock ? " is-marked" : ""}`}
                        disabled={!warehouseProduct || updatingStockStatusId === warehouseProduct?._id}
                        onClick={() => handleOutOfStockToggle(warehouseProduct)}
                      >
                        {updatingStockStatusId === warehouseProduct?._id
                          ? "Updating..."
                          : warehouseProduct?.isOutOfStock
                            ? "Clear out-of-stock mark"
                            : "Mark out of stock"}
                      </button>
                    )}
                    {inventoryControl && (
                      <div className="stock-quantity-controls">
                        <button
                          type="button"
                          className="stock-quantity-button stock-quantity-decrease"
                          aria-label={`Reduce planned quantity of ${stock.product} for selected user`}
                          title={warehouseProduct ? "Reduce the amount assigned; confirm with Assign" : "Product is not in the warehouse catalogue"}
                          disabled={!selectedUserId || assignmentsLoading || Boolean(assignmentError) || !warehouseProduct || displayedHave <= 0 || adjustingProductId === warehouseProduct?._id}
                          onClick={() =>
                            onChangePendingQuantity(
                              warehouseProduct._id,
                              displayedHave - 1
                            )
                          }
                        >
                          −
                        </button>
                        <span
                          className="stock-quantity-count"
                          aria-label={`${displayedHave} units selected for this user`}
                        >
                          {displayedHave}
                        </span>
                        <button
                          type="button"
                          className="stock-quantity-button stock-quantity-increase"
                          aria-label={`Increase planned quantity of ${stock.product} for selected user`}
                          title={warehouseProduct ? "Increase the amount to assign; confirm with Assign" : "Product is not in the warehouse catalogue"}
                          disabled={
                            !selectedUserId ||
                            assignmentsLoading ||
                            Boolean(assignmentError) ||
                            !warehouseProduct ||
                            isOutOfStock ||
                            displayedHave >= assignedQuantity + displayedWarehouse ||
                            adjustingProductId === warehouseProduct?._id
                          }
                          onClick={() =>
                            onChangePendingQuantity(
                              warehouseProduct._id,
                              displayedHave + 1
                            )
                          }
                        >
                          +
                        </button>
                      </div>
                    )}
                    <button className="btn-edit" onClick={() => onEdit(stock)}>Edit</button>
                    {inventoryControl && (
                      <button
                        type="button"
                        className="assign-product-row-button"
                        disabled={
                          !selectedUserId ||
                          assignmentsLoading ||
                          Boolean(assignmentError) ||
                          !warehouseProduct ||
                          displayedHave === assignedQuantity ||
                          adjustingProductId === warehouseProduct?._id
                        }
                        title="Confirm the selected quantity for this user"
                        onClick={() =>
                          onCommitAssignment({
                            userId: selectedUserId,
                            productId: warehouseProduct._id,
                            delta: displayedHave - assignedQuantity,
                          })
                        }
                      >
                        {displayedHave > assignedQuantity
                          ? `Assign +${displayedHave - assignedQuantity}`
                          : displayedHave < assignedQuantity
                            ? `Confirm return ${assignedQuantity - displayedHave}`
                            : "Assign"}
                      </button>
                    )}
                    <button className="delete-action" onClick={() => onDelete(stock.id)}>
                      Delete
                    </button>
                  </div>
                )}
              </td>
            </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function InventoryPage({
  stocks,
  onAdd,
  onEdit,
  onDelete,
  onAssign,
  users,
  warehouseProducts,
  onAdjustStock,
  onToggleOutOfStock,
}) {
  const [search, setSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [assignments, setAssignments] = useState([]);
  const [pendingQuantities, setPendingQuantities] = useState({});
  const [assignmentsLoading, setAssignmentsLoading] = useState(false);
  const [assignmentError, setAssignmentError] = useState("");
  const [adjustingProductId, setAdjustingProductId] = useState("");

  useEffect(() => {
    if (!selectedUserId) {
      return undefined;
    }
    let active = true;
    api.get(`/user-stock/for-user/${selectedUserId}`)
      .then(({ data }) => {
        if (active) {
          setAssignments(Array.isArray(data) ? data : []);
          setAssignmentError("");
        }
      })
      .catch((error) => {
        console.error("Load selected user stock error:", error);
        if (active) {
          setAssignmentError(
            error.response?.data?.message || "Unable to load this user's assigned stock."
          );
        }
      })
      .finally(() => {
        if (active) {
          setAssignmentsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [selectedUserId, warehouseProducts]);

  const inventoryStocks = warehouseProducts.map((product) => {
    const existingStock = stocks.find(
      (stock) =>
        stock.id === product._id ||
        (stock.sku && product.sku && stock.sku === product.sku) ||
        stock.product === product.name
    );

    return {
      ...existingStock,
      id: product._id,
      product: product.name,
      sku: product.sku || existingStock?.sku || "",
      category: product.category,
      price: product.price,
      have: existingStock?.have || 0,
      required: existingStock?.required || 0,
      warehouse: product.quantity,
    };
  });

  const filteredStocks = inventoryStocks.filter((stock) =>
    `${stock.product} ${stock.category} ${stock.sku || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const handleStockAdjustment = async (payload) => {
    setAdjustingProductId(payload.productId);
    try {
      const result = await onAdjustStock(payload);
      if (result) {
        setAssignments((current) => {
          const existing = current.some(
            (entry) => entry.productId === payload.productId
          );
          if (result.assignedQuantity <= 0) {
            return current.filter((entry) => entry.productId !== payload.productId);
          }
          return existing
            ? current.map((entry) =>
                entry.productId === payload.productId
                  ? { ...entry, quantity: result.assignedQuantity }
                  : entry
              )
            : [...current, { productId: payload.productId, quantity: result.assignedQuantity }];
        });
        setPendingQuantities((current) => {
          const next = { ...current };
          delete next[payload.productId];
          return next;
        });
      }
    } finally {
      setAdjustingProductId("");
    }
  };

  const changePendingQuantity = (productId, quantity) => {
    setPendingQuantities((current) => ({
      ...current,
      [productId]: quantity,
    }));
  };

  return (
    <section className="table-card inventory-page-card">
      <div className="inventory-toolbar">
        <div>
          <p className="section-label">INVENTORY CONTROL</p>
          <h3>All stock products</h3>
        </div>

        <div className="toolbar-actions">
          <select
            className="search-input inventory-user-select"
            value={selectedUserId}
            onChange={(event) => {
              setSelectedUserId(event.target.value);
              setAssignments([]);
              setPendingQuantities({});
              setAssignmentsLoading(Boolean(event.target.value));
              setAssignmentError("");
            }}
            aria-label="Select user for stock quantity controls"
          >
            <option value="">Select user for quantity controls</option>
            {users.map((user) => (
              <option key={user._id} value={user._id}>
                {user.name} · {user.isActive ? "Active" : "Signed out"}
              </option>
            ))}
          </select>
          <input
            className="search-input"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search product or category..."
          />

          <button className="primary-small" onClick={onAdd}>
            + Add product
          </button>

          <button className="soft-button inventory-assign-all-button" onClick={onAssign}>
            Assign to user
          </button>
        </div>
      </div>

      {assignmentError && <p className="form-error" role="alert">{assignmentError}</p>}
      <p className="inventory-quantity-hint">
        {selectedUserId
          ? "Use +/− to choose the quantity, then click Assign to apply it. Changes are not saved until confirmed."
          : "Select a user, then choose quantities with +/− and click Assign to confirm each product."}
      </p>

      {filteredStocks.length ? (
        <StockTable
          stocks={filteredStocks}
          onEdit={onEdit}
          onDelete={onDelete}
          inventoryControl
          warehouseProducts={warehouseProducts}
          onToggleOutOfStock={onToggleOutOfStock}
          selectedUserId={selectedUserId}
          assignments={selectedUserId ? assignments : []}
          pendingQuantities={pendingQuantities}
          assignmentsLoading={assignmentsLoading}
          onChangePendingQuantity={changePendingQuantity}
          onCommitAssignment={handleStockAdjustment}
          assignmentError={assignmentError}
          adjustingProductId={adjustingProductId}
        />
      ) : (
        <div className="empty-state">
          <span>⌕</span>
          <h3>No products found</h3>
          <p>Try another search term or add a new product.</p>
        </div>
      )}
    </section>
  );
}

function AssignmentModal({ products, users, initialProductId, onClose, onAssign }) {
  const availableProducts = products.filter(
    (product) => !product.isOutOfStock && product.quantity > 0
  );
  const [selectedUserId, setSelectedUserId] = useState(users[0]?._id || "");
  const [selectedProductId, setSelectedProductId] = useState(
    initialProductId || availableProducts[0]?._id || ""
  );
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!selectedUserId || !selectedProductId || Number(quantity) <= 0) {
      return;
    }

    setSubmitting(true);
    try {
      await onAssign({
        userId: selectedUserId,
        productId: selectedProductId,
        quantity: Number(quantity),
        note,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <form className="product-modal" onSubmit={handleSubmit}>
        <div className="modal-title">
          <div>
            <p className="section-label">ASSIGN STOCK</p>
            <h2>Assign product to active user</h2>
          </div>
          <button type="button" className="close-button" onClick={onClose}>×</button>
        </div>

        <div className="form-grid">
          <label>
            Active user
            <select value={selectedUserId} onChange={(event) => setSelectedUserId(event.target.value)} required>
              {!users.length && <option value="">No active users</option>}
              {users.map((user) => (
                <option key={user._id} value={user._id}>
                  {user.name} ({user.email})
                </option>
              ))}
            </select>
          </label>

          <label>
            Product
            <select value={selectedProductId} onChange={(event) => setSelectedProductId(event.target.value)} required>
              {!availableProducts.length && <option value="">No available products</option>}
              {products.map((product) => (
                <option
                  key={product._id}
                  value={product._id}
                  disabled={product.isOutOfStock || product.quantity <= 0}
                >
                  {product.name} · {product.sku || "No SKU"}
                  {product.isOutOfStock || product.quantity <= 0 ? " · Out of stock" : ""}
                </option>
              ))}
            </select>
          </label>

          <label>
            Quantity
            <input
              type="number"
              min="1"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              required
            />
          </label>

          <label className="full-form-width">
            Note
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Optional assignment note"
            />
          </label>
        </div>

        <div className="modal-actions">
          <button type="button" className="soft-button" onClick={onClose}>Cancel</button>
          <button
            type="submit"
            className="primary-small"
            disabled={submitting || !users.length || !availableProducts.length}
          >
            {submitting ? "Assigning..." : "Assign product"}
          </button>
        </div>
      </form>
    </div>
  );
}

function AnalyticsPage({
  stocks,
  members = [],
  memberStockTotals = [],
  showTeamActivity = false,
  quantityField = "have",
}) {
  const [selectedCategory, setSelectedCategory] = useState("");
  const categoryTotals = stocks.reduce((totals, stock) => {
    const category = normalizeInventoryCategory(stock.category);
    totals.set(
      category,
      (totals.get(category) || 0) + (Number(stock[quantityField]) || 0)
    );
    return totals;
  }, new Map());
  const chartData = [...categoryTotals.keys()]
    .map((category) => {
      const total = categoryTotals.get(category) || 0;
      return {
        category,
        total,
      };
    })
    .filter((item) => item.category.toLowerCase() !== "other")
    .sort((a, b) => a.category.localeCompare(b.category));

  const selectedProducts = stocks.filter(
    (stock) =>
      normalizeInventoryCategory(stock.category) === selectedCategory
  );
  const max = Math.max(...chartData.map((item) => item.total), 1);
  const lowStock = stocks.filter((stock) => needed(stock) > 0);
  const averageCoverage = stocks.length
    ? Math.round(
        stocks.reduce((sum, stock) => sum + progress(stock), 0) / stocks.length
      )
    : 0;
  const totalTeamStock = memberStockTotals.reduce(
    (total, memberStock) => total + (Number(memberStock.quantity) || 0),
    0
  );

  return (
    <div className="analytics-grid">
      <section className="analytics-panel large-panel">
        <div className="card-title-row">
          <div>
            <p className="section-label">STOCK DISTRIBUTION</p>
            <h3>Inventory by category</h3>
          </div>
          <span className="small-status">Live data</span>
        </div>

        {chartData.length ? (
          <div className="column-chart">
            {chartData.map((item, index) => (
              <button
                type="button"
                className={`chart-column${selectedCategory === item.category ? " selected-chart-column" : ""}`}
                key={item.category}
                aria-pressed={selectedCategory === item.category}
                aria-label={`${item.category}: ${item.total} units. Show products in this category.`}
                onClick={() => setSelectedCategory(item.category)}
              >
                <div className="column-value">{item.total}</div>

                <div className="column-track">
                  <span
                    className={item.total === 0 ? "is-empty" : ""}
                    style={{
                      height: item.total > 0 ? `${(item.total / max) * 100}%` : "0%",
                      background: colors[index % colors.length],
                    }}
                  />
                </div>

                <small>{item.category}</small>
              </button>
            ))}
          </div>
        ) : (
          <p className="analytics-empty-state">
            No products yet. Your category distribution will appear here once products are added.
          </p>
        )}

        {selectedCategory ? (
          <div className="category-product-list" aria-live="polite">
            <div className="category-product-list-heading">
              <strong>{selectedCategory}</strong>
              <span>{selectedProducts.length} {selectedProducts.length === 1 ? "product" : "products"}</span>
            </div>
            {selectedProducts.length ? (
              <ul>
                {selectedProducts.map((stock) => (
                  <li key={stock.id}>
                    <span>
                      <strong>{stock.product}</strong>
                      <small>{stock.sku || "No SKU"}</small>
                    </span>
                    <b>{Number(stock[quantityField]) || 0} units</b>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="category-product-empty">
                No products have been added to this category yet.
              </p>
            )}
          </div>
        ) : (
          <p className="category-product-hint">
            Select a category bar to see its products.
          </p>
        )}
      </section>

      <section className="analytics-panel">
        <p className="section-label">STOCK HEALTH</p>
        <h3>Products needing attention</h3>

        <div className="attention-list">
          {lowStock.map((stock) => (
            <div key={stock.id}>
              <span style={{ background: stock.color }}>▦</span>
              <div>
                <strong>{stock.product}</strong>
                <small>{needed(stock)} more units required</small>
              </div>
              <b>{progress(stock)}%</b>
            </div>
          ))}
        </div>
      </section>

      {showTeamActivity ? (
        <section className="analytics-panel">
          <p className="section-label">TEAM ACTIVITY</p>
          <h3>Stock allocation by user</h3>
          <p className="team-stock-caption">
            Each percentage is that user’s share of all currently assigned stock.
          </p>

          <div className="team-progress">
            {members.map((member, index) => {
              const memberName = member.name?.trim() || member.email || "Unnamed user";
              const memberQuantity =
                Number(
                  memberStockTotals.find(
                    (entry) => entry.userId === member.id
                  )?.quantity
                ) || 0;
              const memberProgress = totalTeamStock
                ? Math.round((memberQuantity / totalTeamStock) * 100)
                : 0;

              return (
                <div key={member.id}>
                  <Avatar
                    initials={memberName
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join("")
                      .toUpperCase()}
                    small
                  />
                  <span className="team-member-identity">
                    <strong>{memberName}</strong>
                    {member.email && <small>{member.email}</small>}
                  </span>

                  <div className="mini-progress">
                    <i style={{ width: `${memberProgress}%`, background: colors[index] }} />
                  </div>

                  <b title={`${memberQuantity} units assigned`}>
                    {memberProgress}%
                    <small>{memberQuantity} units</small>
                  </b>
                </div>
              );
            })}
            {!members.length && (
              <p className="analytics-empty-state">
                No registered users are available.
              </p>
            )}
          </div>
        </section>
      ) : (
        <section className="analytics-panel">
          <p className="section-label">INVENTORY PRIORITY</p>
          <h3>Operational focus</h3>

          <div className="attention-list">
            <div>
              <span style={{ background: "#f97316" }}>!</span>
              <div>
                <strong>{lowStock.length} items need replenishment</strong>
                <small>Critical stock review</small>
              </div>
              <b>{lowStock.length}</b>
            </div>

            <div>
              <span style={{ background: "#2563eb" }}>▣</span>
              <div>
                <strong>Average stock coverage</strong>
                <small>{averageCoverage}% complete</small>
              </div>
              <b>{averageCoverage}%</b>
            </div>

            <div>
              <span style={{ background: "#14b8a6" }}>✓</span>
              <div>
                <strong>Healthy inventory</strong>
                <small>{Math.max(stocks.length - lowStock.length, 0)} products on track</small>
              </div>
              <b>{Math.max(stocks.length - lowStock.length, 0)}</b>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function downloadReport(stocks) {
  const headings = [
    "Product",
    "Owner",
    "Category",
    "Have",
    "Required",
    "Needed",
    "Warehouse",
  ];

  const rows = stocks.map((stock) => [
    stock.product,
    stock.owner,
    stock.category,
    stock.have,
    stock.required,
    needed(stock),
    stock.warehouse,
  ]);

  const csv = [headings, ...rows]
    .map((row) => row.map((item) => `"${item}"`).join(","))
    .join("\n");

  const file = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");

  link.href = url;
  link.download = "stockflow-inventory-report.csv";
  link.click();

  URL.revokeObjectURL(url);
}

function ReportsPage({ stocks, onDownload, onReset }) {
  const [showReport, setShowReport]= useState(false);
  const totalNeeded = stocks.reduce((total, stock) => total + needed(stock), 0);

  return (
    <div className="report-grid">
      <section className="report-card report-feature">
        <span>◈</span>

        <div>
          <p className="section-label">EXPORT CENTER</p>
          <h2>Inventory report</h2>
          <p>
            Download all products, stock levels, user assignments, and low-stock
            details as a CSV file.
          </p>
          <button onClick={() => setShowReport(true)}>
  View Report →
</button>
        </div>
      </section>
      {showReport && (
  <section className="report-card report-preview">
    <div className="report-preview-header">
      <div>
        <p className="section-label">REPORT PREVIEW</p>
        <h3>Inventory Report</h3>
        <p>Current inventory details</p>
      </div>

      <button onClick={onDownload}>
        Download CSV ↓
      </button>
    </div>

    <div className="report-summary-grid">
      <div className="report-summary-box">
        <span>Total Products</span>
        <strong>{stocks.length}</strong>
      </div>

      <div className="report-summary-box">
        <span>Total Units</span>
        <strong>
          {stocks.reduce((total, item) => total + item.have, 0)}
        </strong>
      </div>

      <div className="report-summary-box">
        <span>Units Needed</span>
        <strong className="warning-number">
          {totalNeeded}
        </strong>
      </div>
    </div>

    <div className="report-table-wrapper">
      <table className="report-table">
        <thead>
          <tr>
            <th>Product</th>
            <th>SKU</th>
            <th>Category</th>
            <th>User</th>
            <th>Stock</th>
            <th>Required</th>
            <th>Status</th>
          </tr>
        </thead>

        <tbody>
          {stocks.map((stock) => (
            <tr key={stock.id}>
              <td>
                <strong>{stock.product}</strong>
              </td>

              <td>{stock.sku}</td>

              <td>{stock.category}</td>

              <td>{stock.owner}</td>

              <td>{stock.have}</td>

              <td>{stock.required}</td>

              <td>
                {needed(stock) > 0 ? (
                  <span className="report-status low">
                    Low Stock
                  </span>
                ) : (
                  <span className="report-status good">
                    In Stock
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </section>
)}

      <section className="report-card">
        <p className="section-label">REPORT SUMMARY</p>
        <h3>Current inventory</h3>
        <div className="report-number">{stocks.length}</div>
        <p>products currently tracked</p>
      </section>

      <section className="report-card">
        <p className="section-label">SHORTAGE SUMMARY</p>
        <h3>Units needed</h3>
        <div className="report-number warning-number">{totalNeeded}</div>
        <p>units need to be requested</p>
      </section>

      <section className="report-card reset-card">
        <p className="section-label">DEMO SETTINGS</p>
        <h3>Reset demo data</h3>
        <p>Restore the original users, products, and stock information.</p>
        <button onClick={onReset}>Reset all demo data</button>
      </section>
    </div>
  );
}

function UserOverview({ stocks, requests, warehouseProductCount, onNavigate }) {
  const pendingQuantity = requests
    .filter((request) => request.status === "pending")
    .reduce((sum, request) => sum + request.requestedQuantity, 0);
  const readiness = stocks.length
    ? Math.round(
        stocks.reduce((sum, stock) => sum + progress(stock), 0) / stocks.length
      )
    : 0;

  return (
    <div className="content-stack">
      <section className="user-hero">
        <div>
          <span className="pill light-pill">YOUR STOCK READINESS</span>
          <h2>{readiness}% ready for work</h2>
          <p>
            {stocks.length
              ? "Your assigned inventory is shown below."
              : "Your personal inventory is empty. Browse the warehouse to request the stock you need."}
          </p>
        </div>

        <div
          className="readiness-ring"
          style={{ "--progress": `${readiness * 3.6}deg` }}
        >
          <div>
            <strong>{readiness}%</strong>
            <span>available</span>
          </div>
        </div>
      </section>

      <section className="user-summary-grid">
        <StatCard
          icon="▦"
          title="Items assigned"
          value={stocks.length}
          note="Products in your inventory"
          color="#ede9fe"
        />

        <StatCard
          icon="◷"
          title="Requested quantity"
          value={pendingQuantity}
          note="Units awaiting approval"
          color="#ffedd5"
        />

        <StatCard
          icon="◌"
          title="Warehouse stock"
          value={warehouseProductCount}
          note="Products in the warehouse"
          color="#dbeafe"
        />
      </section>

      <section className="my-stock-section">
        <div className="section-heading">
          <div>
            <p className="section-label">MY SUPPLIES</p>
            <h2>Stock assigned to you</h2>
          </div>
          <button className="soft-button" onClick={() => onNavigate("warehouse")}>
            Browse warehouse
          </button>
        </div>

        {stocks.length === 0 ? (
          <div className="empty-state">
            <span>▦</span>
            <h3>No assigned products yet</h3>
            <p>New accounts start with an empty inventory. Warehouse products are available to browse and request.</p>
          </div>
        ) : (
          <div className="stock-card-grid">
            {stocks.map((stock) => (
              <article className="personal-stock-card" key={stock.id}>
                <div className="stock-card-top">
                  <span className="item-icon" style={{ background: `${stock.color}18`, color: stock.color }}>▦</span>
                  <span className="good-badge">Assigned</span>
                  {(stock.isOutOfStock || stock.warehouse <= 0) && (
                    <span className="urgent-badge">Out of stock</span>
                  )}
                </div>
                <p className="section-label" style={{ color: stock.color }}>{stock.category}</p>
                <h3>{stock.product}</h3>
                <span className="table-subtext">{stock.sku || "No SKU"}</span>
                <div className="quantity-row">
                  <div><span>Assigned to you</span><strong>{stock.have}</strong></div>
                  <div><span>Warehouse</span><strong>{stock.warehouse}</strong></div>
                  <div><span>Location</span><strong>{stock.location || "—"}</strong></div>
                </div>
                <div className="stock-price-row">
                  <div><span>Unit price</span><strong>{formatCurrency(stock.price)}</strong></div>
                  <div><span>Assigned value</span><strong>{formatCurrency(stock.have * stock.price)}</strong></div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function WarehouseCatalogue({ products, loading, error, onRequest }) {
  const [search, setSearch] = useState("");
  const [quantities, setQuantities] = useState({});
  const [messages, setMessages] = useState({});
  const [submittingId, setSubmittingId] = useState("");
  const [requestError, setRequestError] = useState("");

  const filteredProducts = products.filter((product) =>
    `${product.name} ${product.sku} ${product.category} ${product.location}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const submitRequest = async (event, product) => {
    event.preventDefault();
    const quantity = Number(quantities[product._id] || 1);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      setRequestError("Enter a quantity that is a positive whole number.");
      return;
    }

    setRequestError("");
    setSubmittingId(product._id);
    try {
      await onRequest({
        productId: product._id,
        quantity,
        message: messages[product._id] || "",
      });
      setQuantities((current) => ({ ...current, [product._id]: 1 }));
      setMessages((current) => ({ ...current, [product._id]: "" }));
    } catch (requestFailure) {
      setRequestError(requestFailure);
    } finally {
      setSubmittingId("");
    }
  };

  return (
    <section className="table-card warehouse-catalogue">
      <div className="inventory-toolbar">
        <div>
          <p className="section-label">SHARED WAREHOUSE</p>
          <h3>Browse products to request</h3>
          <p className="table-subtext">Warehouse stock is shared. Viewing products does not add them to your personal inventory.</p>
        </div>
        <input
          className="search-input"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search name, SKU, or category..."
          aria-label="Search warehouse products"
        />
      </div>

      {requestError && <p className="form-error">{requestError}</p>}
      {loading && <div className="empty-state"><h3>Loading warehouse products...</h3></div>}
      {!loading && error && <div className="empty-state"><h3>Could not load warehouse products</h3><p>{error}</p></div>}
      {!loading && !error && filteredProducts.length === 0 && (
        <div className="empty-state">
          <span>⌕</span>
          <h3>{products.length ? "No matching products" : "No warehouse products yet"}</h3>
          <p>{products.length ? "Try changing your search." : "Products added to the warehouse will appear here."}</p>
        </div>
      )}

      {!loading && !error && filteredProducts.length > 0 && (
        <div className="warehouse-product-grid">
          {filteredProducts.map((product) => (
            <article className="warehouse-product-card" key={product._id}>
              <div className="stock-card-top">
                <span className="item-icon" style={{ background: "#eff6ff", color: "#2563eb" }}>▣</span>
                <span className={product.isOutOfStock || product.quantity <= 0 ? "urgent-badge" : "good-badge"}>
                  {product.isOutOfStock || product.quantity <= 0 ? "Out of stock" : "In stock"}
                </span>
              </div>
              <p className="section-label">{product.category}</p>
              <h3>{product.name}</h3>
              <p className="table-subtext">{product.sku || "No SKU"} · {product.location || "Main Store"}</p>
              <div className="warehouse-product-details">
                <span>Available <strong>{product.quantity}</strong></span>
                <span>Unit price <strong>{formatCurrency(product.price)}</strong></span>
                <span>Request total <strong>{formatCurrency((Number(quantities[product._id] ?? 1) || 0) * (Number(product.price) || 0))}</strong></span>
              </div>
              <form onSubmit={(event) => submitRequest(event, product)}>
                <label>
                  Quantity requested
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={quantities[product._id] ?? 1}
                    onChange={(event) => setQuantities((current) => ({ ...current, [product._id]: event.target.value }))}
                    required
                  />
                </label>
                <label>
                  Reason (optional)
                  <input
                    value={messages[product._id] || ""}
                    onChange={(event) => setMessages((current) => ({ ...current, [product._id]: event.target.value }))}
                    maxLength="500"
                    placeholder="What do you need it for?"
                  />
                </label>
                <button
                  className="request-button"
                  type="submit"
                  disabled={submittingId === product._id || product.isOutOfStock || product.quantity <= 0}
                >
                  {submittingId === product._id
                    ? "Submitting..."
                    : product.isOutOfStock || product.quantity <= 0
                      ? "Out of stock"
                      : "Request stock"}
                </button>
              </form>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function StockRequestHistory({ requests, loading, error }) {
  return (
    <section className="table-card">
      <div className="inventory-toolbar">
        <div>
          <p className="section-label">MY STOCK REQUESTS</p>
          <h3>Request history</h3>
        </div>
      </div>
      {loading && <div className="empty-state"><h3>Loading your requests...</h3></div>}
      {!loading && error && <div className="empty-state"><h3>Could not load requests</h3><p>{error}</p></div>}
      {!loading && !error && requests.length === 0 && (
        <div className="empty-state">
          <span>◷</span>
          <h3>No stock requested</h3>
          <p>Your requested quantity is 0. Browse the warehouse to request products when you need them.</p>
        </div>
      )}
      {!loading && !error && requests.length > 0 && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Product</th><th>Quantity</th><th>Unit price</th><th>Total</th><th>Requested</th><th>Status</th><th>Approved</th><th>Admin response</th></tr>
            </thead>
            <tbody>
              {requests.map((request) => (
                <tr key={request._id}>
                  <td><strong>{request.productName}</strong></td>
                  <td>{request.requestedQuantity}</td>
                  <td>{formatCurrency(request.unitPrice)}</td>
                  <td>{formatCurrency(request.requestedQuantity * request.unitPrice)}</td>
                  <td>{new Date(request.createdAt).toLocaleDateString()}</td>
                  <td><span className={`request-status ${request.status}`}>{request.status}</span></td>
                  <td>{request.approvedQuantity ?? "—"}</td>
                  <td>{request.adminResponse || request.message || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function AdminStockRequestsPage({ onProcessed }) {
  const [requests, setRequests] = useState([]);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingId, setProcessingId] = useState("");

  const loadRequests = async () => {
    try {
      setLoading(true);
      setError("");
      const { data } = await api.get("/stock-requests");
      setRequests(Array.isArray(data) ? data : []);
    } catch (loadError) {
      setError(loadError.response?.data?.message || "Unable to load stock requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadRequests();
  }, []);

  const processRequest = async (request, action) => {
    const reason = action === "reject"
      ? window.prompt("Optional reason for rejecting this request:", "") ?? null
      : "";
    if (reason === null) return;

    setProcessingId(request._id);
    setError("");
    try {
      if (action === "approve") {
        await api.patch(`/stock-requests/${request._id}/approve`);
      } else {
        await api.patch(`/stock-requests/${request._id}/reject`, { reason });
      }
      await loadRequests();
      await onProcessed();
    } catch (processError) {
      setError(processError.response?.data?.message || "Unable to process this request.");
    } finally {
      setProcessingId("");
    }
  };

  const visibleRequests = requests.filter((request) => {
    const matchesStatus = status === "all" || request.status === status;
    const matchesSearch = `${request.userName} ${request.userEmail} ${request.productName}`
      .toLowerCase()
      .includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  return (
    <section className="table-card stock-requests-page">
      <div className="inventory-toolbar">
        <div>
          <p className="section-label">USER REQUESTS</p>
          <h3>Stock request approvals</h3>
          <p className="table-subtext">{requests.filter((request) => request.status === "pending").length} pending requests</p>
        </div>
        <div className="toolbar-actions">
          <input className="search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search user or product..." />
          <select className="request-filter" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>
      {error && <p className="form-error">{error}</p>}
      {loading ? <div className="empty-state"><h3>Loading stock requests...</h3></div> : visibleRequests.length === 0 ? (
        <div className="empty-state"><span>◷</span><h3>No matching requests</h3><p>New requests from users will appear here.</p></div>
      ) : (
        <div className="request-list">
          {visibleRequests.map((request) => (
            <article className="request-row" key={request._id}>
              <div className="request-row-main">
                <p className="section-label">{request.productName} · {request.requestedQuantity} units</p>
                <h4>{request.userName}</h4>
                <p>{request.userEmail} · {new Date(request.createdAt).toLocaleString()}</p>
                {request.message && <p className="request-reason">Reason: {request.message}</p>}
              </div>
              <span className={`request-status ${request.status}`}>{request.status}</span>
              {request.status === "pending" && (
                <div className="request-actions">
                  <button className="primary-small" disabled={processingId === request._id} onClick={() => processRequest(request, "approve")}>
                    {processingId === request._id ? "Processing..." : "Approve"}
                  </button>
                  <button className="soft-button" disabled={processingId === request._id} onClick={() => processRequest(request, "reject")}>Reject</button>
                </div>
              )}
              {request.status !== "pending" && request.adminResponse && <p className="request-reason">{request.adminResponse}</p>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
function ActiveUsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadUsers = async () => {
      try {
        setLoading(true);
        setError("");

        const { data } = await api.get("/users");

        if (Array.isArray(data)) {
          setUsers(data);
        } else if (Array.isArray(data.users)) {
          setUsers(data.users);
        } else {
          throw new Error("Users data is not an array");
        }
      } catch (err) {
        console.error("Users API error:", err);
        setError(
          err.response?.data?.message ||
            err.message ||
            "Failed to load users."
        );
      } finally {
        setLoading(false);
      }
    };

    loadUsers();
  }, []);

  return (
    <section className="table-card inventory-page-card">
      <div className="inventory-toolbar">
        <div>
          <p className="section-label">USER MANAGEMENT</p>

          <h3>Active users</h3>

          <p className="table-subtext">
            Users registered in the Inventory Management System.
          </p>
        </div>

        <div className="active-user-count">
          {users.length} Users
        </div>
      </div>

      {loading && (
        <div className="empty-state">
          <span>◌</span>
          <h3>Loading users...</h3>
          <p>Connecting to MongoDB...</p>
        </div>
      )}

      {!loading && error && (
        <div className="empty-state">
          <span>⚠</span>

          <h3>Unable to load users</h3>

          <p>{error}</p>

          <p>
            Check the browser Console for more details.
          </p>
        </div>
      )}

      {!loading && !error && users.length > 0 && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Registered</th>
              </tr>
            </thead>

            <tbody>
              {users.map((user) => (
                <tr key={user._id}>
                  <td>
                    <div className="user-cell">
                      <Avatar
                        initials={user.name
                          .split(" ")
                          .map((word) => word[0])
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                        small
                      />

                      <div>
                        <strong>{user.name}</strong>
                      </div>
                    </div>
                  </td>

                  <td>{user.email}</td>

                  <td>
                    <span className="role-tag">
                      {user.role}
                    </span>
                  </td>

                  <td>
                    <span className="status online">
                      Active
                    </span>
                  </td>

                  <td>
                    {user.createdAt
                      ? new Date(
                          user.createdAt
                        ).toLocaleDateString()
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !error && users.length === 0 && (
        <div className="empty-state">
          <span>◉</span>

          <h3>No registered users found</h3>

          <p>
            MongoDB returned an empty user list.
          </p>
        </div>
      )}
    </section>
  );
}

function RemoveUsersPage({ currentUserId, onUsersChanged }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const loadUsers = async () => {
      try {
        setLoading(true);
        setError("");
        const { data } = await api.get("/users");

        if (!Array.isArray(data)) {
          throw new Error("The server returned an invalid users list.");
        }

        setUsers(data);
      } catch (loadError) {
        console.error("Users API error:", loadError);
        setError(
          loadError.response?.data?.message ||
            loadError.message ||
            "Failed to load users."
        );
      } finally {
        setLoading(false);
      }
    };

    loadUsers();
  }, []);

  const eligibleUsers = users.filter(
    (user) => String(user._id) !== String(currentUserId)
  );

  const removeUser = async (user) => {
    if (
      !window.confirm(
        `Remove ${user.name} (${user.email})? This cannot be undone.`
      )
    ) {
      return;
    }

    setRemovingId(user._id);
    setError("");
    setMessage("");

    try {
      const { data } = await api.delete(`/users/${user._id}`);
      setMessage(data.message || `${user.name} was removed.`);
      setUsers((currentUsers) =>
        currentUsers.filter((currentUser) => currentUser._id !== user._id)
      );
      await onUsersChanged();

      try {
        const { data: refreshedUsers } = await api.get("/users");

        if (!Array.isArray(refreshedUsers)) {
          throw new Error("The server returned an invalid users list.");
        }

        setUsers(refreshedUsers);
      } catch (refreshError) {
        console.error("Refresh users error:", refreshError);
        setError(
          `User removed, but the list could not be refreshed: ${
            refreshError.response?.data?.message ||
            refreshError.message ||
            "Unknown error."
          }`
        );
      }
    } catch (removeError) {
      console.error("Remove user error:", removeError);
      setError(
        removeError.response?.data?.message ||
          "Failed to remove this user. Please try again."
      );
    } finally {
      setRemovingId("");
    }
  };

  return (
    <section className="table-card inventory-page-card">
      <div className="inventory-toolbar">
        <div>
          <p className="section-label">USER MANAGEMENT</p>
          <h3>Remove users</h3>
          <p className="table-subtext">
            Remove registered user accounts. This does not affect inventory
            records.
          </p>
        </div>

        <div className="active-user-count">
          {eligibleUsers.length} Users
        </div>
      </div>

      {message && (
        <p className="user-management-message success" role="status">
          {message}
        </p>
      )}

      {error && (
        <p className="user-management-message error" role="alert">
          {error}
        </p>
      )}

      {loading && (
        <div className="empty-state">
          <span>◌</span>
          <h3>Loading users...</h3>
          <p>Connecting to MongoDB...</p>
        </div>
      )}

      {!loading && !error && eligibleUsers.length > 0 && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Registered</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {eligibleUsers.map((user) => (
                <tr key={user._id}>
                  <td>
                    <div className="user-cell">
                      <Avatar
                        initials={(user.name || "?")
                          .split(" ")
                          .map((word) => word[0])
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                        small
                      />
                      <div>
                        <strong>{user.name || "Unknown user"}</strong>
                      </div>
                    </div>
                  </td>

                  <td>{user.email}</td>

                  <td>
                    <span className="role-tag">{user.role || "user"}</span>
                  </td>

                  <td>
                    <span className="status online">
                      {user.status || "Active"}
                    </span>
                  </td>

                  <td>
                    {user.createdAt
                      ? new Date(user.createdAt).toLocaleDateString()
                      : "—"}
                  </td>

                  <td>
                    <button
                      className="remove-user-button"
                      type="button"
                      onClick={() => removeUser(user)}
                      disabled={Boolean(removingId)}
                    >
                      {removingId === user._id ? "Removing..." : "Remove"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !error && eligibleUsers.length === 0 && (
        <div className="empty-state">
          <span>♙</span>
          <h3>No users available to remove</h3>
          <p>There are no eligible registered user accounts.</p>
        </div>
      )}
    </section>
  );
}

function NotificationItems({ notifications, adminMode, onNavigate, onMarkRead }) {
  if (!notifications.length) {
    return null;
  }

  return (
    <div className="notification-list">
      {notifications.map((notification) => (
        <div
          className={`notification-card${notification.read ? " notification-read" : ""}`}
          key={notification._id}
        >
          <div className="notification-icon">✦</div>

          <div className="notification-content">
            <div className="notification-title-row">
              <h4>{notification.title}</h4>
              {!notification.read && <span className="new-badge">NEW</span>}
            </div>

            <p>{notification.message}</p>
            <small>
              {notification.createdAt
                ? new Date(notification.createdAt).toLocaleString()
                : ""}
            </small>
          </div>

          {(adminMode && notification.type === "stock-request" && onNavigate) ||
          !notification.read ? (
            <div className="notification-actions">
              {adminMode && notification.type === "stock-request" && onNavigate && (
                <button
                  className="notification-review-button"
                  onClick={() => onNavigate("stock-requests")}
                >
                  Review request
                </button>
              )}
              {!notification.read && (
                <button
                  className="notification-read-button"
                  onClick={() => onMarkRead(notification._id)}
                >
                  Mark read
                </button>
              )}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function AdminNotificationsPage({
  adminMode = true,
  onNavigate,
  onUnreadCountChange,
  onUnseenStockRequestEmailsChange,
}) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const newUserNotifications = notifications.filter(
    (notification) => notification.type === "new-user"
  );
  const stockRequestNotifications = notifications.filter(
    (notification) => notification.type === "stock-request"
  );
  const otherNotifications = notifications.filter(
    (notification) =>
      notification.type !== "new-user" &&
      notification.type !== "stock-request"
  );

  // Load notifications from MongoDB
  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const { data } = await api.get("/notifications");

      if (Array.isArray(data)) {
        setNotifications(data);
        onUnreadCountChange?.(data.filter((notification) => !notification.read).length);
        onUnseenStockRequestEmailsChange?.(
          getUnseenStockRequestUserEmails(data)
        );
      } else {
        setNotifications([]);
        onUnreadCountChange?.(0);
        onUnseenStockRequestEmailsChange?.([]);
      }
    } catch (err) {
      console.error(
        "Notifications API error:",
        err
      );

      setError(
        "Unable to load notifications from MongoDB."
      );
    } finally {
      setLoading(false);
    }
  }, [onUnreadCountChange, onUnseenStockRequestEmailsChange]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadNotifications();
  }, [loadNotifications]);

  // Mark notification as read
  const markAsRead = async (id) => {
    try {
      const { data: updatedNotification } = await api.put(`/notifications/${id}/read`);

      const updatedNotifications = notifications.map((notification) =>
          notification._id === updatedNotification._id
            ? updatedNotification
            : notification
        );
      setNotifications(updatedNotifications);
      onUnseenStockRequestEmailsChange?.(
        getUnseenStockRequestUserEmails(updatedNotifications)
      );
      onUnreadCountChange?.((count) => Math.max(count - 1, 0));
    } catch (err) {
      console.error(
        "Mark notification read error:",
        err
      );
    }
  };

  // Delete all notifications
  const clearNotifications = async () => {
    try {
      await api.delete("/notifications");

      setNotifications([]);
      onUnreadCountChange?.(0);
      onUnseenStockRequestEmailsChange?.([]);
    } catch (err) {
      console.error(
        "Clear notifications error:",
        err
      );
    }
  };

  return (
    <section className="table-card notifications-page">
      <div className="inventory-toolbar">
        <div>
          <p className="section-label">
            {adminMode ? "ADMIN ALERTS" : "ACCOUNT UPDATES"}
          </p>

          <h3>{adminMode ? "Notifications" : "Your notifications"}</h3>

          <p className="table-subtext">
            {adminMode
              ? "New user registrations and stock requests, organized separately."
              : "Updates about your stock requests and allocations."}
          </p>
        </div>

        {notifications.length > 0 && (
          <button
            className="soft-button"
            onClick={clearNotifications}
          >
            Clear all
          </button>
        )}
      </div>

      {loading && (
        <div className="empty-state">
          <span>◌</span>

          <h3>Loading notifications...</h3>

          <p>
            Connecting to MongoDB...
          </p>
        </div>
      )}

      {!loading && error && (
        <div className="empty-state">
          <span>⚠</span>

          <h3>Unable to load notifications</h3>

          <p>{error}</p>
        </div>
      )}

      {!loading && !error && adminMode && (
        <div className="admin-notification-sections">
          <section className="admin-notification-section">
            <div className="admin-notification-section-heading">
              <div>
                <h4>New users</h4>
                <p>New accounts registered in the application.</p>
              </div>
              <span>{newUserNotifications.length}</span>
            </div>
            {newUserNotifications.length ? (
              <NotificationItems
                notifications={newUserNotifications}
                adminMode={false}
                onMarkRead={markAsRead}
              />
            ) : (
              <p className="admin-notification-empty">No new user registrations.</p>
            )}
          </section>

          <section className="admin-notification-section">
            <div className="admin-notification-section-heading">
              <div>
                <h4>New stock requests</h4>
                <p>Review and process requests from users.</p>
              </div>
              <span>{stockRequestNotifications.length}</span>
            </div>
            {stockRequestNotifications.length ? (
              <NotificationItems
                notifications={stockRequestNotifications}
                adminMode={true}
                onNavigate={onNavigate}
                onMarkRead={markAsRead}
              />
            ) : (
              <p className="admin-notification-empty">No new stock requests.</p>
            )}
            {otherNotifications.length > 0 && (
              <div className="admin-notification-other">
                <h5>Other updates</h5>
                <NotificationItems
                  notifications={otherNotifications}
                  adminMode={false}
                  onMarkRead={markAsRead}
                />
              </div>
            )}
          </section>
        </div>
      )}

      {!loading && !error && !adminMode && notifications.length > 0 && (
        <NotificationItems
          notifications={notifications}
          adminMode={false}
          onMarkRead={markAsRead}
        />
      )}

      {!loading &&
        !error &&
        !adminMode &&
        notifications.length === 0 && (
          <div className="empty-state">
            <span>✓</span>

            <h3>No notifications</h3>

            <p>
              {adminMode
                ? "New registrations and stock requests will appear in their sections above."
                : "Updates about your account will appear here."}
            </p>
          </div>
        )}
    </section>
  );
}
export default function App() {
  const [session, setSession] = useState(null);
  const [publicView, setPublicView] = useState("home");
  const [activePage, setActivePage] = useState("overview");
  const [stocks, setStocks] = useStoredState("stockflow-products", DEFAULT_STOCK);
  const [modalProduct, setModalProduct] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [assignmentProductId, setAssignmentProductId] = useState("");
  const [inventoryUsers, setInventoryUsers] = useState([]);
  const [recentLogins, setRecentLogins] = useState([]);
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [teamStockTotals, setTeamStockTotals] = useState([]);
  const [inventoryProducts, setInventoryProducts] = useState([]);
  const [currentUserStock, setCurrentUserStock] = useState([]);
  const [warehouseProducts, setWarehouseProducts] = useState([]);
  const [userRequests, setUserRequests] = useState([]);
  const [userWorkspaceLoading, setUserWorkspaceLoading] = useState(false);
  const [userWorkspaceError, setUserWorkspaceError] = useState("");
  const [toast, setToast] = useState("");
  const [toastType, setToastType] = useState("success");
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [unseenStockRequestUserEmails, setUnseenStockRequestUserEmails] = useState([]);
  const toastTimeout = useRef(null);

  const showToast = (message, type = "success") => {
    window.clearTimeout(toastTimeout.current);
    setToast(message);
    setToastType(type);
    toastTimeout.current = window.setTimeout(() => setToast(""), 3500);
  };

  useEffect(() => () => window.clearTimeout(toastTimeout.current), []);

  useEffect(() => {
    if (!session) {
      return undefined;
    }

    let active = true;
    const refreshUnreadNotifications = async () => {
      try {
        const { data } = await api.get("/notifications");
        if (active) {
          const notifications = Array.isArray(data) ? data : [];
          setUnreadNotificationCount(
            notifications.filter((notification) => !notification.read).length
          );
          if (session.role === "admin") {
            setUnseenStockRequestUserEmails(
              getUnseenStockRequestUserEmails(notifications)
            );
          }
        }
      } catch (error) {
        console.error("Unread notification count error:", error);
      }
    };

    refreshUnreadNotifications();
    const intervalId = window.setInterval(refreshUnreadNotifications, 30000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [session]);

  const loadAdminAssignmentData = useCallback(async () => {
    if (!session || session.role !== "admin") {
      return;
    }

    try {
      const [
        { data: productsData },
        { data: registeredUsersData },
        { data: teamStockData },
      ] = await Promise.all([
        api.get("/products"),
        api.get("/users"),
        api.get("/user-stock/team-summary"),
      ]);

      setInventoryUsers(
        (Array.isArray(registeredUsersData) ? registeredUsersData : []).map(
          (user) => ({
            _id: user._id,
            name: user.name,
            email: user.email,
            isActive: user.isActive,
          })
        )
      );
      setTeamStockTotals(Array.isArray(teamStockData) ? teamStockData : []);
      setInventoryProducts(Array.isArray(productsData) ? productsData : []);
      setRegisteredUsers(
        (Array.isArray(registeredUsersData) ? registeredUsersData : []).map(
          (user) => ({ id: user._id, name: user.name, email: user.email })
        )
      );
    } catch (error) {
      console.error("Admin assignment data load error:", error);
      setInventoryUsers([]);
      setTeamStockTotals([]);
      setInventoryProducts([]);
      setRegisteredUsers([]);
    }
  }, [session]);

  const loadRecentLogins = useCallback(async () => {
    if (!session || session.role !== "admin") {
      return;
    }

    try {
      const { data } = await api.get("/users/recent-logins");
      setRecentLogins(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Recent login data load error:", error);
      setRecentLogins([]);
    }
  }, [session]);

  const loadUserWorkspace = useCallback(async () => {
    if (!session || session.role !== "user") {
      return;
    }

    try {
      const [{ data: assignedData }, { data: warehouseData }, { data: requestData }] =
        await Promise.all([
          api.get("/user-stock"),
          api.get("/products"),
          api.get("/stock-requests/mine"),
        ]);

      setCurrentUserStock(
        (Array.isArray(assignedData) ? assignedData : []).map((stock, index) => ({
          id: stock._id,
          productId: stock.productId,
          product: stock.productName,
          sku: stock.sku,
          category: stock.category,
          price: Number(stock.price) || 0,
          isOutOfStock: Boolean(stock.isOutOfStock),
          have: stock.currentQuantity,
          required: stock.currentQuantity,
          warehouse: stock.availableQuantity,
          location: stock.location,
          color: colors[index % colors.length],
        }))
      );
      setWarehouseProducts(Array.isArray(warehouseData) ? warehouseData : []);
      setUserRequests(Array.isArray(requestData) ? requestData : []);
      setUserWorkspaceError("");
    } catch (error) {
      console.error("Load user inventory error:", error);
      setUserWorkspaceError(
        error.response?.data?.message || "Unable to load your inventory and warehouse products."
      );
    } finally {
      setUserWorkspaceLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (session?.role === "admin") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadAdminAssignmentData();
      const intervalId = window.setInterval(loadAdminAssignmentData, 30 * 1000);
      return () => window.clearInterval(intervalId);
    }
    return undefined;
  }, [loadAdminAssignmentData, session]);

  useEffect(() => {
    if (session?.role !== "admin") {
      return undefined;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadRecentLogins();
    const intervalId = window.setInterval(loadRecentLogins, 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [loadRecentLogins, session?.role]);

  useEffect(() => {
    if (session?.role === "user") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUserWorkspaceLoading(true);
      loadUserWorkspace();
      const intervalId = window.setInterval(loadUserWorkspace, 30 * 1000);
      return () => window.clearInterval(intervalId);
    }
    return undefined;
  }, [loadUserWorkspace, session]);

  const handleLogin = (account) => {
    const loginDate = new Date();

    const loggedInUser = {
      ...account,
      greeting: getGreeting(loginDate),
      loginTime: formatLoginTime(loginDate),
    };

    setSession(loggedInUser);
    setActivePage("overview");

  };

  const handleLogout = async () => {
    try {
      await api.post("/users/logout");
    } catch (error) {
      console.error("Logout request failed:", error);
    } finally {
      localStorage.removeItem("inventory_token");
      setUnreadNotificationCount(0);
      setUnseenStockRequestUserEmails([]);
      setCurrentUserStock([]);
      setWarehouseProducts([]);
      setInventoryUsers([]);
      setUserRequests([]);
      setRecentLogins([]);
      setUserWorkspaceError("");
      setUserWorkspaceLoading(false);
      setSession(null);
    }
  };

  const submitStockRequest = async ({ productId, quantity, message }) => {
    try {
      const { data } = await api.post("/stock-requests", {
        productId,
        quantity,
        message,
      });
      showToast(data.message || "Stock request submitted.");
      await loadUserWorkspace();
    } catch (error) {
      const messageText = error.response?.data?.message || "Unable to submit your stock request.";
      showToast(messageText);
      throw messageText;
    }
  };

  const assignProductToUser = async ({ userId, productId, quantity, note }) => {
    try {
      const { data } = await api.post("/user-stock/assign", {
        userId,
        productId,
        quantity,
        note,
      });

      showToast(data.message || "Product assigned successfully.");
      await loadAdminAssignmentData();
      return data;
    } catch (error) {
      const message = error.response?.data?.message || "Unable to assign product.";
      showToast(message);
      throw error;
    }
  };

  const adjustProductForUser = async ({ userId, productId, delta }) => {
    try {
      const { data } = await api.post("/user-stock/adjust", {
        userId,
        productId,
        delta,
      });

      setInventoryProducts((current) =>
        current.map((product) =>
          product._id === productId
            ? { ...product, quantity: data.warehouseQuantity }
            : product
        )
      );
      setStocks((current) =>
        current.map((stock) =>
          stock.id === productId
            ? { ...stock, warehouse: data.warehouseQuantity }
            : stock
        )
      );
      setTeamStockTotals((current) => {
        const existing = current.find((entry) => entry.userId === userId);
        const nextQuantity = Math.max((Number(existing?.quantity) || 0) + delta, 0);
        return nextQuantity > 0
          ? existing
            ? current.map((entry) =>
                entry.userId === userId
                  ? { ...entry, quantity: nextQuantity }
                  : entry
              )
            : [...current, { userId, quantity: nextQuantity }]
          : current.filter((entry) => entry.userId !== userId);
      });
      showToast(data.message || "User stock updated.");
      return data;
    } catch (error) {
      console.error("Adjust user stock error:", error);
      showToast(
        error.response?.data?.message || "Unable to update assigned stock.",
        "error"
      );
      return null;
    }
  };

  const saveProduct = async (product) => {
    try {
      const { data } = modalProduct
        ? await api.patch(`/products/${modalProduct.id}`, {
            name: product.product,
            sku: product.sku,
            category: product.category,
            quantity: product.warehouse,
            price: product.price,
          })
        : await api.post("/products", {
            name: product.product,
            category: product.category,
            quantity: product.warehouse,
            price: product.price,
          });

      setInventoryProducts((current) =>
        modalProduct
          ? current.map((item) => (item._id === data._id ? data : item))
          : [data, ...current]
      );
      if (modalProduct) {
        setStocks((current) =>
          current.map((item) =>
            item.id === modalProduct.id
              ? {
                  ...item,
                  product: data.name,
                  sku: data.sku || "",
                  category: data.category,
                  warehouse: data.quantity,
                  price: data.price,
                  updated: "Just now",
                }
              : item
          )
        );
      } else {
        setStocks((current) => [
          ...current,
          {
            id: data._id,
            product: data.name,
            sku: data.sku || "",
            category: data.category,
            have: product.have,
            required: product.required,
            warehouse: data.quantity,
            color: colors[current.length % colors.length],
            updated: "Just now",
          },
        ]);
      }
      showToast(modalProduct ? "Product updated successfully." : "New product added to the warehouse.");
      return true;
    } catch (error) {
      console.error("Save warehouse product error:", error);
      showToast(
        error.response?.data?.message ||
          `Unable to ${modalProduct ? "update" : "add"} product in the warehouse.`,
        "error"
      );
      return false;
    }
  };

  const deleteProduct = async (id) => {
    const warehouseProduct = inventoryProducts.find(
      (product) => product._id === String(id)
    );

    if (!warehouseProduct) {
      showToast("Product was not found in the warehouse.", "error");
      return;
    }

    if (!window.confirm(`Delete "${warehouseProduct.name}" from inventory?`)) {
      return;
    }

    try {
      await api.delete(`/products/${warehouseProduct._id}`);
      setInventoryProducts((current) =>
        current.filter((product) => product._id !== warehouseProduct._id)
      );

      setStocks((current) =>
        current.filter(
          (stock) =>
            stock.id !== warehouseProduct?._id &&
            stock.sku !== warehouseProduct?.sku &&
            stock.product !== warehouseProduct?.name
        )
      );
      showToast("Product deleted from inventory.");
    } catch (error) {
      console.error("Delete warehouse product error:", error);
      showToast(
        error.response?.data?.message || "Unable to delete product from the warehouse.",
        "error"
      );
    }
  };

  const resetData = () => {
    if (window.confirm("Reset all demo products?")) {
      setStocks(DEFAULT_STOCK);
      showToast("Demo data restored.");
    }
  };

  if (!session) {
    if (publicView === "signin" || publicView === "signup") {
      return (
        <LoginPage
          initialMode={publicView}
          onBack={() => setPublicView("signin")}
          onLogin={handleLogin}
        />
      );
    }

    return (
      <PublicSite
        onSignIn={() => setPublicView("signin")}
        onRegister={() => setPublicView("signup")}
      />
    );
  }

  const firstName = session.name.split(" ")[0];
  const adminAnalyticsStocks = inventoryProducts.map((product, index) => {
    const quantity = Number(product.quantity) || 0;
    return {
      id: product._id,
      product: product.name,
      sku: product.sku || "",
      category: product.category,
      have: quantity,
      required: Math.max(Number(product.reorderPoint) || 5, 1),
      warehouse: quantity,
      color: colors[index % colors.length],
    };
  });

  const pageInfo = {
    overview:
      session.role === "admin"
        ? [
            `${session.greeting}, ${firstName}`,
            `You logged in at ${session.loginTime}. Here is your inventory overview.`,
          ]
        : [
            `${session.greeting}, ${firstName}`,
            `You logged in at ${session.loginTime}. Check your supplies and request stock.`,
          ],

    inventory: ["Inventory", "View, manage, and act on all product stock levels."],
    warehouse: ["Warehouse", "Browse warehouse products and request the stock you need."],
    requests: ["My Requests", "Review the status and history of your stock requests."],
    "stock-requests": ["Stock Requests", "Review and process user requests for warehouse stock."],
    analytics: ["Analytics", "Explore inventory health and stock completion trends."],
    reports: ["Reports", "Download and review your current inventory reports."],
    profile: ["My Profile", "View your account email and manage your password."],
    users: [
      "Active Users",
      "View users registered in the Inventory Management System.",
    ],

    "remove-users": [
      "Remove Users",
      "Review and remove registered user accounts.",
    ],

notifications: [
  "Notifications",
  "View new user registrations and system notifications.",
],
  };

  const [title, subtitle] = pageInfo[activePage];

  const adminContent = {
    overview: (
      <AdminOverview
        stocks={stocks}
        warehouseProducts={inventoryProducts}
        users={inventoryUsers}
        teamStockTotals={teamStockTotals}
        unseenStockRequestUserEmails={unseenStockRequestUserEmails}
        recentLogins={recentLogins}
        onNavigate={setActivePage}
      />
    ),

    inventory: (
      <InventoryPage
        stocks={stocks}
        users={inventoryUsers}
        warehouseProducts={inventoryProducts}
        onAdd={() => {
          setModalProduct(null);
          setShowModal(true);
        }}
        onEdit={(product) => {
          setModalProduct(product);
          setShowModal(true);
        }}
        onDelete={deleteProduct}
        onAssign={() => {
          setAssignmentProductId("");
          setShowAssignmentModal(true);
        }}
        onAdjustStock={adjustProductForUser}
        onToggleOutOfStock={async (product) => {
          try {
            const { data } = await api.patch(`/products/${product._id}/out-of-stock`, {
              isOutOfStock: !product.isOutOfStock,
            });
            setInventoryProducts((current) =>
              current.map((item) => (item._id === data._id ? data : item))
            );
            showToast(
              data.isOutOfStock
                ? `${data.name} marked out of stock for users.`
                : `${data.name} is available to users again.`
            );
          } catch (error) {
            console.error("Update product stock status error:", error);
            showToast(
              error.response?.data?.message || "Unable to update product stock status.",
              "error"
            );
          }
        }}
      />
    ),

    analytics: (
      <AnalyticsPage
        stocks={adminAnalyticsStocks}
        members={registeredUsers}
        memberStockTotals={teamStockTotals}
        showTeamActivity={true}
        quantityField="warehouse"
      />
    ),

    reports: (
      <ReportsPage
        stocks={stocks}
        onDownload={() => {
          downloadReport(stocks);
          showToast("Inventory report downloaded.");
        }}
        onReset={resetData}
      />
    ),
    users: <ActiveUsersPage />,
    "remove-users": (
      <RemoveUsersPage
        currentUserId={session.id}
        onUsersChanged={loadAdminAssignmentData}
      />
    ),
    notifications: (
      <AdminNotificationsPage
        adminMode
        onNavigate={setActivePage}
        onUnreadCountChange={setUnreadNotificationCount}
        onUnseenStockRequestEmailsChange={setUnseenStockRequestUserEmails}
      />
    ),
    "stock-requests": (
      <AdminStockRequestsPage onProcessed={loadAdminAssignmentData} />
    ),
    profile: <ProfilePage user={session} />,
    
  };


  const userContent = {
    overview: (
      <UserOverview
        stocks={currentUserStock}
        requests={userRequests}
        warehouseProductCount={warehouseProducts.length}
        onNavigate={setActivePage}
      />
    ),

    inventory: (
      <section className="table-card inventory-page-card">
        <div className="card-title-row">
          <div>
            <p className="section-label">MY INVENTORY</p>
            <h3>Products assigned to you</h3>
          </div>
        </div>

        <StockTable
          stocks={currentUserStock}
          userMode
        />
      </section>
    ),

    warehouse: (
      <WarehouseCatalogue
        products={warehouseProducts}
        loading={userWorkspaceLoading}
        error={userWorkspaceError}
        onRequest={submitStockRequest}
      />
    ),

    requests: (
      <StockRequestHistory
        requests={userRequests}
        loading={userWorkspaceLoading}
        error={userWorkspaceError}
      />
    ),

    notifications: (
      <AdminNotificationsPage
        adminMode={false}
        onUnreadCountChange={setUnreadNotificationCount}
      />
    ),

    analytics: (
      <AnalyticsPage
        stocks={currentUserStock}
        showTeamActivity={false}
      />
    ),

    reports: (
      <ReportsPage
        stocks={currentUserStock}
        onDownload={() => {
          downloadReport(currentUserStock);
          showToast("Your stock report downloaded.");
        }}
        onReset={() => showToast("Only an admin can reset all data.")}
      />
    ),
    profile: <ProfilePage user={session} />,
  };

  return (
    <div className="app-shell">
      <Sidebar
        user={session}
        activePage={activePage}
        onNavigate={setActivePage}
        onLogout={handleLogout}
        unreadNotificationCount={unreadNotificationCount}
      />

      <main className="main-content">
        <Header
          user={session}
          title={title}
          subtitle={subtitle}
          onLogout={handleLogout}
          onAddProduct={() => {
            setModalProduct(null);
            setShowModal(true);
          }}
        />

        {session.role === "admin"
          ? adminContent[activePage]
          : userContent[activePage]}
      </main>

      {showModal && (
        <ProductModal
          product={modalProduct}
          onClose={() => {
            setShowModal(false);
            setModalProduct(null);
          }}
          onSave={saveProduct}
        />
      )}

      {showAssignmentModal && (
        <AssignmentModal
          products={inventoryProducts}
          users={inventoryUsers}
          initialProductId={assignmentProductId}
          onClose={() => {
            setShowAssignmentModal(false);
            setAssignmentProductId("");
          }}
          onAssign={async (payload) => {
            await assignProductToUser(payload);
            setShowAssignmentModal(false);
            setAssignmentProductId("");
          }}
        />
      )}

      <Toast
        message={toast}
        type={toastType}
        onClose={() => {
          window.clearTimeout(toastTimeout.current);
          setToast("");
        }}
      />
    </div>
  );
}