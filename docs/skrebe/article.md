# Java JDBC ku PostgreSQL: Gía Kompletu pa Prinsipianti

**Audiensia:** Prinsipianti
**Linguajen/Stack:** Java, PostgreSQL
**Topiku:** Koneksun ku Bazi di Dadus
**Tempu Estimadu:** 35 minutu
**Prekizitu:** Java instaladu (JDK 17+), PostgreSQL ta kori, sintaxi baziku di Java

---

## 1. Kuzé ki Bu Ta Kriâ

Na fin di es tutorial, bu ta konsigi:

- Konekta bu aplikasun Java ku un bazi di dadus PostgreSQL
- Faze tudu operason CRUD (Create, Read, Update, Delete)
- Skrebe query seguru ki ta preveni ataki di SQL injection
- Intende objetu prinsipal di JDBC i manera ki es ta trabadja djuntu

**Resultadu Final:** Un programa Java ki ta le i skrebe dadus na PostgreSQL di forma seguru.

---

## 2. Vizun Jeral di Konseitu (Porkê)

JDBC (Java Database Connectivity) é API padraun ki ta permiti aplikasun Java komunika ku bazi di dadus. Pensa nel komu un tradutor universal entre bu kodigo Java i kualker bazi di dadus SQL.

**Porkê aprende JDBC?**

- É fundason di tudu trabadju ku bazi di dadus na Java, mesmu si mas tardi bu uza framework komu Spring Data o Hibernate
- Intende JDBC ta djuda-bu debug problema na framework di nivel mas altu
- As vezes bu prizisa kontrolu di nivel baxu ki so JDBC ta da

**Trez Objetu Prinsipal**

JDBC ta trabadja ku trez komponenti prinsipal:

| Komponenti                        | Analogia          | Objetivu                                 |
| --------------------------------- | ----------------- | ---------------------------------------- |
| **Connection**                    | Xamada telefoniku | Abri linha pa bazi di dadus              |
| **Statement / PreparedStatement** | Mensajen          | Leva bu query SQL                        |
| **ResultSet**                     | Resposta          | Konten dadus ki bazi di dadus ta devolve |

---

## 3. Ezemplu Minimu ki Ta Funxona

Mos faze algu ta funxona primeiru, dipoi mos intende.

**Setup (Maven):**

Djunta driver di PostgreSQL na bu `pom.xml`:

```xml
<dependency>
    <groupId>org.postgresql</groupId>
    <artifactId>postgresql</artifactId>
    <version>42.7.2</version>
</dependency>
```

> 💡 **Dika:** Si bu ka ta uza Maven, baxa `.jar` di [jdbc.postgresql.org/download](https://jdbc.postgresql.org/download/) i djunta-l na bu classpath.

**Kodigo:**

Kriâ un fixeru txomadu `JdbcDemo.java`:

```java
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

public class JdbcDemo {

    // Konfigurason di bazi di dadus
    private static final String URL = "jdbc:postgresql://localhost:5432/bu_bazi";
    private static final String USER = "bu_uzuariu";
    private static final String PASSWORD = "bu_senha";

    public static void main(String[] args) {

        // "try-with-resources" ta fecha koneksun automatikamenti
        try (Connection conn = DriverManager.getConnection(URL, USER, PASSWORD)) {

            System.out.println("Konektadu ku PostgreSQL!");

            // Query simples
            String sql = "SELECT version()";
            try (PreparedStatement pstmt = conn.prepareStatement(sql);
                 ResultSet rs = pstmt.executeQuery()) {

                if (rs.next()) {
                    System.out.println("Versun di bazi: " + rs.getString(1));
                }
            }

        } catch (SQLException e) {
            System.err.println("Koneksun falha!");
            e.printStackTrace();
        }
    }
}
```

**Saída Esperadu:**

```
Konektadu ku PostgreSQL!
Versun di bazi: PostgreSQL 16.2 on x86_64-pc-linux-gnu...
```

> ⚠️ **Atensun:** Troka `bu_bazi`, `bu_uzuariu`, i `bu_senha` ku bu kredensial real di PostgreSQL.

---

## 4. Pasu Guiadu

### Pasu 1: Intende URL di Koneksun

URL di JDBC é bu endereso pa bazi di dadus. Mos diskonpõe-l:

```
jdbc:postgresql://localhost:5432/bu_bazi
│    │           │         │    │
│    │           │         │    └── Nomi di bazi di dadus
│    │           │         └── Porta (5432 é padraun di PostgreSQL)
│    │           └── Host (localhost pa lokal, o IP/dominiu)
│    └── Tipu di bazi (postgresql)
└── Protokolu (sempri "jdbc:")
```

**Kodigo:**

```java
// Bazi di dadus lokal
String URL = "jdbc:postgresql://localhost:5432/nhaapp";

// Bazi di dadus remotu
String URL = "jdbc:postgresql://db.ezemplu.com:5432/produsun";

// Ku SSL
String URL = "jdbc:postgresql://localhost:5432/nhaapp?ssl=true";
```

**Kuzé ki ta kontese:**

- Java ta uza es URL pa atxa driver di PostgreSQL automatikamenti
- Driver ta traduz bu xamada Java pa protokolu di rede di PostgreSQL
- Si URL sta eradu, bu ta odja erru "No suitable driver found"

---

### Pasu 2: Kriâ un Tabela

Antis di mos inseri dadus, mos prizisa un tabela. Oia manera di kriâ un di Java:

```java
public static void criaTabela(Connection conn) throws SQLException {
    String sql = """
        CREATE TABLE IF NOT EXISTS uzuarius (
            id SERIAL PRIMARY KEY,
            nomi_uzuariu VARCHAR(50) NOT NULL,
            email VARCHAR(100) UNIQUE NOT NULL,
            kriadu_na TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """;

    try (PreparedStatement pstmt = conn.prepareStatement(sql)) {
        pstmt.executeUpdate();
        System.out.println("Tabela 'uzuarius' sta prontu.");
    }
}
```

**Kuzé ki ta kontese:**

- `CREATE TABLE IF NOT EXISTS` ta evita erru si tabela dja existe
- `SERIAL` ta kria un ID ki ta inkrementa automatikamenti
- `executeUpdate()` ta uzadu pa SQL ki ta modifika dadus (CREATE, INSERT, UPDATE, DELETE)

**Testa-l:**

```java
public static void main(String[] args) {
    try (Connection conn = DriverManager.getConnection(URL, USER, PASSWORD)) {
        criaTabela(conn);
    } catch (SQLException e) {
        e.printStackTrace();
    }
}
```

**Resultadu esperadu:** `Tabela 'uzuarius' sta prontu.`

---

### Pasu 3: Inseri Dadus (Create)

Agora mos inseri un uzuariu. É li ki **PreparedStatement** ta bira kritiku.

```java
public static int inseriUzuariu(Connection conn, String nomiUzuariu, String email)
        throws SQLException {

    String sql = "INSERT INTO uzuarius (nomi_uzuariu, email) VALUES (?, ?)";

    try (PreparedStatement pstmt = conn.prepareStatement(sql)) {
        pstmt.setString(1, nomiUzuariu);  // Primeiru ?
        pstmt.setString(2, email);         // Segundu ?

        int linhasAfetadus = pstmt.executeUpdate();
        System.out.println("Inseridu " + linhasAfetadus + " uzuariu(s).");
        return linhasAfetadus;
    }
}
```

**Kuzé ki ta kontese:**

- Placeholder `?` ta numeradu kumesandu di 1
- `setString(1, nomiUzuariu)` ta enxi primeiru `?` ku valur di nomiUzuariu
- Bazi di dadus ta trata input di uzuariu estritamenti komu DADUS, nunka komu kodigo SQL
- Es ta preveni ataki di SQL injection (mas sobri es mas tardi)

**Testa-l:**

```java
inseriUzuariu(conn, "maria_silva", "maria@ezemplu.com");
inseriUzuariu(conn, "joao_santos", "joao@ezemplu.com");
```

**Resultadu esperadu:**

```
Inseridu 1 uzuariu(s).
Inseridu 1 uzuariu(s).
```

---

### Pasu 4: Le Dadus (Read)

Ora di ritrova dadus uzandu `SELECT` i prosesa `ResultSet`:

```java
public static void listaUzuariusTudu(Connection conn) throws SQLException {
    String sql = "SELECT id, nomi_uzuariu, email, kriadu_na FROM uzuarius";

    try (PreparedStatement pstmt = conn.prepareStatement(sql);
         ResultSet rs = pstmt.executeQuery()) {

        System.out.println("\n--- Tudu Uzuarius ---");
        while (rs.next()) {
            int id = rs.getInt("id");
            String nomiUzuariu = rs.getString("nomi_uzuariu");
            String email = rs.getString("email");

            System.out.printf("ID: %d | Uzuariu: %s | Email: %s%n",
                              id, nomiUzuariu, email);
        }
    }
}
```

**Kuzé ki ta kontese:**

- `executeQuery()` ta devolve un `ResultSet` (uza es pa statement SELECT)
- `rs.next()` ta move pa prosima linha i ta devolve `false` kuandu kaba
- `rs.getString("nomi_koluna")` ta estrai dadus pa nomi di koluna
- Bu pode tanbé uza `rs.getString(1)` pa odja pa pozisun di koluna (kumesa na 1)

> 💡 **Dika:** Sempri uza nomi di koluna invés di pozisun - é mas lejivel i ta sobrevive reordenasun di koluna.

**Resultadu esperadu:**

```
--- Tudu Uzuarius ---
ID: 1 | Uzuariu: maria_silva | Email: maria@ezemplu.com
ID: 2 | Uzuariu: joao_santos | Email: joao@ezemplu.com
```

---

### Pasu 5: Atxa un Uzuariu Spesifiku

Mutas vezes bu prizisa atxa dadus bazadu na kondison:

```java
public static void atxaUzuariuPorEmail(Connection conn, String email)
        throws SQLException {

    String sql = "SELECT id, nomi_uzuariu FROM uzuarius WHERE email = ?";

    try (PreparedStatement pstmt = conn.prepareStatement(sql)) {
        pstmt.setString(1, email);

        try (ResultSet rs = pstmt.executeQuery()) {
            if (rs.next()) {
                System.out.printf("Atxadu: %s (ID: %d)%n",
                                  rs.getString("nomi_uzuariu"),
                                  rs.getInt("id"));
            } else {
                System.out.println("Uzuariu ka atxadu.");
            }
        }
    }
}
```

**Testa-l:**

```java
atxaUzuariuPorEmail(conn, "maria@ezemplu.com");
atxaUzuariuPorEmail(conn, "naexiste@ezemplu.com");
```

**Resultadu esperadu:**

```
Atxadu: maria_silva (ID: 1)
Uzuariu ka atxadu.
```

---

### Verifikasun di Progresu

```
--- Verifikasun di Progresu ---

Na es pontu, bu debe tene:
- ✅ Konektadu ku PostgreSQL di Java
- ✅ Kriadu un tabela ku CREATE TABLE
- ✅ Inseridu linhas ku INSERT
- ✅ Ritrovadu dadus ku SELECT
- ✅ Uzadu query parametrizadu ku ?

Si nau, revê Pasu 1-5 o konsulta seksun Rezolve Problema abaxu.
```

---

### Pasu 6: Atualiza Dadus (Update)

Modifika registru esistenti ku UPDATE:

```java
public static int atualizaEmailUzuariu(Connection conn, int uzuariuId, String nobuEmail)
        throws SQLException {

    String sql = "UPDATE uzuarius SET email = ? WHERE id = ?";

    try (PreparedStatement pstmt = conn.prepareStatement(sql)) {
        pstmt.setString(1, nobuEmail);
        pstmt.setInt(2, uzuariuId);

        int linhasAfetadus = pstmt.executeUpdate();
        System.out.println("Atualizadu " + linhasAfetadus + " uzuariu(s).");
        return linhasAfetadus;
    }
}
```

**Kuzé ki ta kontese:**

- `executeUpdate()` ta devolve numeru di linhas afetadus
- Si 0 linha foi atualizadu, uzuariu ku es ID ka existe
- Sempri uza klauzula WHERE, o bu ta atualiza TUDU linhas!

> ⚠️ **Atensun:** Kori `UPDATE uzuarius SET email = 'test@test.com'` sen WHERE ta muda email di TUDU uzuariu. Sempri verifica dublu bu klauzula WHERE.

---

### Pasu 7: Apaga Dadus (Delete)

Remove registru ku DELETE:

```java
public static int apagaUzuariu(Connection conn, int uzuariuId) throws SQLException {
    String sql = "DELETE FROM uzuarius WHERE id = ?";

    try (PreparedStatement pstmt = conn.prepareStatement(sql)) {
        pstmt.setInt(1, uzuariuId);

        int linhasAfetadus = pstmt.executeUpdate();
        System.out.println("Apagadu " + linhasAfetadus + " uzuariu(s).");
        return linhasAfetadus;
    }
}
```

**Testa-l:**

```java
apagaUzuariu(conn, 1);      // Apaga uzuariu ku ID 1
listaUzuariusTudu(conn);    // Verifica ki el bai
```

---

## 5. Intende ResultSet Mas Fundu

Dezenvolvedor nobu mutas vezes ta konfundi `ResultSet` ku un `List` o `Array` di Java. El **KA É** un kolesun di dadus na memoria di bu komputador.

### Manera ki ResultSet Ta Funxona Mesmu

```
Bazi di dadus atxa 10,000 linhas ki ta korresponde ku bu query
          │
          ▼
   ┌─────────────────┐
   │   ResultSet     │ ← Kursor ta ponta pa linha atual
   │   (link vivu)   │
   └─────────────────┘
          │
          ▼
      rs.next()  →  Pidi bazi di dadus: "Manda-m PROSIMA linha"
          │
          ▼
   rs.getString()  →  Le dadus di linha atual na memoria
```

**Implikasun importanti:**

- `Connection` debe fika ABERTU enkuantu bu ta loop atraves di ResultSet
- Bu so pode move pa frenti pa padraun (ka pode volta atras)
- Si bu fecha Connection, ResultSet ta mori mesmu ora

**Ezemplu di kuzé ki KA DEBE faze:**

```java
// ERADU - Connection ta fecha antis di mos le resultadu!
ResultSet pegaUzuarius() throws SQLException {
    Connection conn = DriverManager.getConnection(URL, USER, PASSWORD);
    PreparedStatement pstmt = conn.prepareStatement("SELECT * FROM uzuarius");
    return pstmt.executeQuery();  // Connection fecha, ResultSet mori!
}
```

**Abordajen koretu - prosesa dentru di koneksun:**

```java
List<Uzuariu> pegaUzuarius() throws SQLException {
    List<Uzuariu> uzuarius = new ArrayList<>();

    try (Connection conn = DriverManager.getConnection(URL, USER, PASSWORD);
         PreparedStatement pstmt = conn.prepareStatement("SELECT * FROM uzuarius");
         ResultSet rs = pstmt.executeQuery()) {

        while (rs.next()) {
            uzuarius.add(new Uzuariu(rs.getInt("id"), rs.getString("nomi_uzuariu")));
        }
    }

    return uzuarius;  // Connection fechadu, mas dadus sta seguru na lista
}
```

---

## 6. Dezafiu

**Tarefa:** Konstrui un livru di enderesus simples na linha di komandu ki ta permiti-bu djunta, lista, buska, i apaga kontatus.

**Rekizitus:**

1. Kriâ un tabela `kontatus` ku: `id`, `nomi`, `telefoni`, `email`
2. Implementa es operasons:
   - Djunta un nobu kontatu
   - Lista tudu kontatus
   - Buska pa nomi (match parsial uzandu LIKE)
   - Apaga un kontatu pa ID
3. Uza `PreparedStatement` pa tudu query

**Dikas:**

- Pa match parsial, uza: `WHERE nomi ILIKE ?` i seta parametru pa `"%termuBuska%"`
- Uza un menu loop simples ku `Scanner` pa input di uzuariu

<details><summary>Soluson</summary>

```java
import java.sql.*;
import java.util.Scanner;

public class LivruEnderesus {
    private static final String URL = "jdbc:postgresql://localhost:5432/livruenderesus";
    private static final String USER = "bu_uzuariu";
    private static final String PASSWORD = "bu_senha";

    public static void main(String[] args) {
        try (Connection conn = DriverManager.getConnection(URL, USER, PASSWORD)) {
            criaTabelaKontatus(conn);
            koriMenu(conn);
        } catch (SQLException e) {
            e.printStackTrace();
        }
    }

    static void criaTabelaKontatus(Connection conn) throws SQLException {
        String sql = """
            CREATE TABLE IF NOT EXISTS kontatus (
                id SERIAL PRIMARY KEY,
                nomi VARCHAR(100) NOT NULL,
                telefoni VARCHAR(20),
                email VARCHAR(100)
            )
            """;
        try (PreparedStatement pstmt = conn.prepareStatement(sql)) {
            pstmt.executeUpdate();
        }
    }

    static void koriMenu(Connection conn) throws SQLException {
        Scanner scanner = new Scanner(System.in);
        while (true) {
            System.out.println("\n1. Djunta  2. Lista  3. Buska  4. Apaga  5. Sai");
            String escolha = scanner.nextLine();

            switch (escolha) {
                case "1" -> djuntaKontatu(conn, scanner);
                case "2" -> listaKontatus(conn);
                case "3" -> buskaKontatus(conn, scanner);
                case "4" -> apagaKontatu(conn, scanner);
                case "5" -> { return; }
            }
        }
    }

    static void djuntaKontatu(Connection conn, Scanner scanner) throws SQLException {
        System.out.print("Nomi: ");
        String nomi = scanner.nextLine();
        System.out.print("Telefoni: ");
        String telefoni = scanner.nextLine();
        System.out.print("Email: ");
        String email = scanner.nextLine();

        String sql = "INSERT INTO kontatus (nomi, telefoni, email) VALUES (?, ?, ?)";
        try (PreparedStatement pstmt = conn.prepareStatement(sql)) {
            pstmt.setString(1, nomi);
            pstmt.setString(2, telefoni);
            pstmt.setString(3, email);
            pstmt.executeUpdate();
            System.out.println("Kontatu djuntadu!");
        }
    }

    static void listaKontatus(Connection conn) throws SQLException {
        String sql = "SELECT id, nomi, telefoni, email FROM kontatus ORDER BY nomi";
        try (PreparedStatement pstmt = conn.prepareStatement(sql);
             ResultSet rs = pstmt.executeQuery()) {
            System.out.println("\n--- Kontatus ---");
            while (rs.next()) {
                System.out.printf("%d. %s | %s | %s%n",
                    rs.getInt("id"),
                    rs.getString("nomi"),
                    rs.getString("telefoni"),
                    rs.getString("email"));
            }
        }
    }

    static void buskaKontatus(Connection conn, Scanner scanner) throws SQLException {
        System.out.print("Buska nomi: ");
        String termu = scanner.nextLine();

        String sql = "SELECT id, nomi, telefoni FROM kontatus WHERE nomi ILIKE ?";
        try (PreparedStatement pstmt = conn.prepareStatement(sql)) {
            pstmt.setString(1, "%" + termu + "%");
            try (ResultSet rs = pstmt.executeQuery()) {
                while (rs.next()) {
                    System.out.printf("%d. %s - %s%n",
                        rs.getInt("id"),
                        rs.getString("nomi"),
                        rs.getString("telefoni"));
                }
            }
        }
    }

    static void apagaKontatu(Connection conn, Scanner scanner) throws SQLException {
        System.out.print("ID di kontatu pa apaga: ");
        int id = Integer.parseInt(scanner.nextLine());

        String sql = "DELETE FROM kontatus WHERE id = ?";
        try (PreparedStatement pstmt = conn.prepareStatement(sql)) {
            pstmt.setInt(1, id);
            int apagadu = pstmt.executeUpdate();
            System.out.println(apagadu > 0 ? "Apagadu!" : "Ka atxadu.");
        }
    }
}
```

**Saída:**

```
1. Djunta  2. Lista  3. Buska  4. Apaga  5. Sai
1
Nomi: Ana Costa
Telefoni: 555-1234
Email: ana@email.com
Kontatu djuntadu!
```

</details>

---

## 7. Rezolve Problema & Erru Komun

### Erru: "No suitable driver found for jdbc:postgresql://..."

**Kauza:** JAR di driver JDBC di PostgreSQL ka sta na bu classpath.

**Soluson:**

```xml
<!-- Djunta na pom.xml si ta uza Maven -->
<dependency>
    <groupId>org.postgresql</groupId>
    <artifactId>postgresql</artifactId>
    <version>42.7.2</version>
</dependency>
```

O baxa JAR i djunta manualmenti:

```bash
java -cp ".:postgresql-42.7.2.jar" JdbcDemo
```

---

### Erru: "Connection refused" o "Connection timed out"

**Kauza:** PostgreSQL ka ta kori, o host/porta eradu.

**Soluson:**

1. Verifica si PostgreSQL ta kori:

   ```bash
   # Linux/Mac
   pg_isready

   # O verifica servisu
   sudo systemctl status postgresql
   ```

2. Verifica porta (padraun é 5432):

   ```bash
   psql -h localhost -p 5432 -U bu_uzuariu
   ```

3. Verifica `pg_hba.conf` ta permiti koneksun di bu IP

---

### Erru: "FATAL: password authentication failed"

**Kauza:** Nomi di uzuariu o senha eradu.

**Soluson:**

1. Verifica ki kredensial ta funxona na psql:

   ```bash
   psql -U bu_uzuariu -d bu_bazi
   ```

2. Verifica erru di digitasun na bu kodigo Java
3. Garanti ki uzuariu tene permisun CONNECT na bazi di dadus

---

### Erru Komun: SQL Injection

**Problema:** Konkatenar input di uzuariu diretamenti na string SQL.

**Porkê ta falha:**

```java
// PERIGOZU - Nunka faze es!
String sql = "SELECT * FROM uzuarius WHERE nomi_uzuariu = '" + inputUzuariu + "'";

// Si inputUzuariu é: "'; DROP TABLE uzuarius; --"
// Query ta bira: SELECT * FROM uzuarius WHERE nomi_uzuariu = ''; DROP TABLE uzuarius; --'
```

**Abordajen koretu:**

```java
// SEGURU - Sempri uza PreparedStatement
String sql = "SELECT * FROM uzuarius WHERE nomi_uzuariu = ?";
PreparedStatement pstmt = conn.prepareStatement(sql);
pstmt.setString(1, inputUzuariu);  // Input ta tratadu komu dadus, nunka komu kodigo
```

---

### Erru Komun: Vazamentu di Rekursus

**Problema:** Ka fecha objetu Connection, Statement, o ResultSet.

**Porkê ta falha:**

- Koneksun di bazi di dadus é karu i limitadu
- Koneksun vazadu ta esgota pool di koneksun di bazi di dadus
- Bu aplikasun eventualmenti ta krax ku "too many connections"

**Abordajen koretu:**

```java
// SEMPRI uza try-with-resources
try (Connection conn = DriverManager.getConnection(URL, USER, PASSWORD);
     PreparedStatement pstmt = conn.prepareStatement(sql);
     ResultSet rs = pstmt.executeQuery()) {

    // Trabadja ku resultadus

} // Tudu trez ta fechadu automatikamenti li, mesmu si exesun akontese
```

---

## 8. Rezumu & Prosimus Pasusus

### Kuzé ki Bu Aprende

- ✅ Manera di konekta Java ku PostgreSQL uzandu JDBC
- ✅ Trez objetu prinsipal: Connection, PreparedStatement, ResultSet
- ✅ Manera di faze operason CRUD di forma seguru
- ✅ Porkê PreparedStatement ta preveni SQL injection
- ✅ Manera ki ResultSet ta funxona komu kursor (ka é kolesun)
- ✅ Jestsun koretu di rekursus ku try-with-resources

### Referensia Rapidu

```java
// Konekta
Connection conn = DriverManager.getConnection(
    "jdbc:postgresql://localhost:5432/nomibazi", "uzuariu", "senha");

// Query ku parametrus (SELECT)
PreparedStatement pstmt = conn.prepareStatement("SELECT * FROM uzuarius WHERE id = ?");
pstmt.setInt(1, uzuariuId);
ResultSet rs = pstmt.executeQuery();

// Modifika dadus (INSERT, UPDATE, DELETE)
PreparedStatement pstmt = conn.prepareStatement("INSERT INTO uzuarius (nomi) VALUES (?)");
pstmt.setString(1, nomi);
int linhasAfetadus = pstmt.executeUpdate();

// Sempri fecha rekursus (uza try-with-resources)
```

### Prosimus Pasusus

1. **Imediatu:** Tenta dezafiu di Livru di Enderesus li nriba
2. **Explora:** Aprende sobri Connection Pooling ku HikariCP (esensial pa produsun)
3. **Fundu:** Studa Transaksun - manera di agrupa operason multiplu ki ta susede o falha djuntu
4. **Konstrui:** Kriâ un REST API simples ki ta uza JDBC pa armazenamentu di dadus

**Rekursus Rekumendadu:**

- [Dokumentasun JDBC di PostgreSQL](https://jdbc.postgresql.org/documentation/) - Docs ofisial di driver
- [Tutorial JDBC di Baeldung](https://www.baeldung.com/java-jdbc) - Mas ezemplus
- [HikariCP](https://github.com/brettwooldridge/HikariCP) - Connection pooling pa produsun

---

## Apendisi

### Notus di Seguransa

- **Nunka** guarda kredensial di bazi di dadus na kodigo fonti pa produsun
- Uza variavel di ambienti o jestor di segredu:
  ```java
  String url = System.getenv("DATABASE_URL");
  String user = System.getenv("DATABASE_USER");
  String password = System.getenv("DATABASE_PASSWORD");
  ```
- Sempri uza PreparedStatement, nunka konkatenar input di uzuariu
- Da uzuarius di bazi di dadus so permisun ki es prizisa (prinsipiu di minimu privilejiu)

### Txeklista pa Produsun

- [ ] Ta uza connection pooling (HikariCP, c3p0, o similar)
- [ ] Kredensial guardadu di forma seguru (variavel ambienti, jestor di segredu)
- [ ] Tudu query ta uza PreparedStatement
- [ ] Tudu rekursus fechadu ku try-with-resources
- [ ] Timeout konfiguradu pa koneksun i query
- [ ] Tratamentu di erru i logging adequadu
- [ ] Uzuariu di bazi di dadus tene permisun minimu nesesariu

---

**Sobri Es Tutorial**

Kriadu ku [Claude Code](https://claude.com/claude-code)

**Nôs ta studa, nôs ta kriâ, nôs ta partilha!**
