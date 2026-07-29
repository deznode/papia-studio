# Test Violations

Sample text with ALUPEC violations for testing Trust Guards quality checks.

## Forbidden Characters (Errors)

These contain characters not used in ALUPEC orthography:

- `Coração` → should be `Korason` (ç → s)
- `Não` → should be `Ka` (ã → a, wrong word)
- `Informação` → should be `Informason` (ç → s)
- `Avião` → should be `Avion` (ã → a)

**Test sentence:**

> Kel informação e importante pa koração.

Expected: 2 errors (informação, koração)

## Digraph Errors

Wrong digraph usage (ch should be tx before vowels):

- `chiga` → should be `txiga`
- `chuva` → should be `txuba`
- `chefo` → should be `xefe`

**Test sentence:**

> E chiga sedo pa txoma karu.

Expected: 1 error (chiga)

## Calques (Warnings)

Portuguese/English calques that should use Kriolu alternatives:

- `mas` → should be `ma`
- `porque` → should be `pamodi`
- `porkê` → should be `pamodi`
- `não` → should be `ka`
- `nao` → should be `ka`

**Test sentence:**

> N sta kontenti mas n ka sabi porque.

Expected: 2 warnings (mas, porque)

## Function Words

Incorrect function word forms:

- `pra` → should be `pa`
- `p'` → should be `pa`
- `n'` → should be `na`
- `k'` → should be `ku`
- `co` → should be `ku`
- `d'` → should be `di`

**Test sentence:**

> E bai pra kasa n' kel dia.

Expected: 2 warnings (pra, n')

## Preservation (Info)

Source text with elements that should be preserved in translation:

**Source:**

> The meeting is at 10:30 AM. Contact john@example.com or visit https://example.com for details. Reference ID: ABC-123.

**Target (missing elements):**

> Reunião e na manha.

Expected: 4 info annotations (missing 10:30, email, URL, ID)

## Combined Test Document

Use this complete document to test all rule types at once:

---

**Source:**
Hello! The meeting starts at 10:30 AM. Please contact support@papia.cv for questions.

**Target (with violations):**
Oi! Reunião ta kumesa. Kontakta pa pergunta.

N sta kontenti mas n ka sabi porque kel informação chiga tardi pra mi.

---

Expected results:

- 2 errors: informação (ç), chiga (ch→tx)
- 2 warnings: mas (→ma), porque (→pamodi), pra (→pa)
- 2 info: missing 10:30, missing email
