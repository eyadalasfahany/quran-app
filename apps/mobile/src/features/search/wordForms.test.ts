import { wordForms } from './wordForms';

describe('wordForms', () => {
  it('puts the token first and never repeats a form', () => {
    const forms = wordForms('عرفات');
    expect(forms[0]).toBe('عرفات');
    expect(new Set(forms).size).toBe(forms.length);
  });

  it('finds «بعرفات» from «عرفات» (the attached ب)', () => {
    expect(wordForms('عرفات')).toEqual(expect.arrayContaining(['بعرفات', 'العرفات', 'وعرفات', 'فعرفات', 'لعرفات', 'كعرفات']));
  });

  it('finds «والطواف» and «للطواف» from «الطواف» (the definite article, longer than four letters)', () => {
    const forms = wordForms('الطواف');
    expect(forms).toEqual(
      expect.arrayContaining(['الطواف', 'والطواف', 'فالطواف', 'بالطواف', 'كالطواف', 'للطواف', 'وبالطواف', 'وللطواف']),
    );
    expect(new Set(forms).size).toBe(forms.length);
  });

  it('finds «الحج» from «حج», and the attached forms of a short word', () => {
    expect(wordForms('حج')).toEqual(expect.arrayContaining(['حج', 'الحج', 'والحج', 'للحج']));
  });

  it('adds only the attached letters, not the prefixed definite form, for a word of exactly two letters', () => {
    const forms = wordForms('حج');
    expect(forms).not.toContain('بحج');
    expect(forms).not.toContain('لحج');
  });

  it('gives one form for a single letter, digits and Latin', () => {
    expect(wordForms('ب')).toEqual(['ب']);
    expect(wordForms('12')).toEqual(['12']);
    expect(wordForms('hajj')).toEqual(['hajj']);
  });

  it('keeps the first form as the token when the token starts with «ال» but is short', () => {
    const forms = wordForms('الحج');
    expect(forms[0]).toBe('الحج');
    expect(forms).toEqual(expect.arrayContaining(['والحج', 'فالحج', 'بالحج', 'كالحج']));
  });
});
