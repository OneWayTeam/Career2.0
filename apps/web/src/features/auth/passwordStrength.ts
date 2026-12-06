export interface PasswordStrength {
  hasLength: boolean;
  hasLetter: boolean;
  hasDigit: boolean;
  level: 'empty' | 'weak' | 'medium' | 'strong';
  label: string;
  bars: number;
}

export function evaluatePassword(password: string): PasswordStrength {
  const hasLength = password.length >= 8;
  const hasLetter = /[A-Za-zА-Яа-я]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasExtra =
    password.length >= 12 || (/[A-ZА-Я]/.test(password) && /[^A-Za-zА-Яа-я0-9]/.test(password));
  const metCount = Number(hasLength) + Number(hasLetter) + Number(hasDigit);

  let level: PasswordStrength['level'] = 'empty';
  let label = 'Введите пароль';
  let bars = 0;

  if (password.length > 0) {
    if (metCount <= 1) {
      level = 'weak';
      label = 'Слабый';
      bars = 1;
    } else if (metCount === 2 || (metCount === 3 && !hasExtra)) {
      level = metCount === 3 ? 'strong' : 'medium';
      label = metCount === 3 ? 'Надёжный' : 'Средний';
      bars = metCount === 3 ? 3 : 2;
    } else {
      level = 'strong';
      label = 'Отличный';
      bars = 3;
    }
  }

  return { hasLength, hasLetter, hasDigit, level, label, bars };
}
