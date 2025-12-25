// Email validation
function validateEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
}

// Phone validation (10 digits)
function validatePhone(phone) {
  const re = /^\d{10}$/;
  return re.test(phone.replace(/\D/g, ''));
}

// Password validation
function validatePassword(password) {
  return password.length >= 6;
}

// Name validation
function validateName(name) {
  return name.length >= 3;
}