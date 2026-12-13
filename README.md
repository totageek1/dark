# DARK Fórum — versão grátis (Render + Neon)

Fórum de mistérios usável, com visual inspirado nos prints: login escuro com a
TV antiga embaixo, posts em cartões marrom-escuros, nome em laranja, cargo e
assinatura. Personagens e textos iniciais são originais e editáveis.

Nesta versão são dois serviços grátis:

- **Render** roda o site.
- **Neon** guarda as contas e os posts num banco Postgres.

Assim não precisa do disco persistente pago do Render. O site grátis do Render
ainda dorme depois de um tempo sem visita e demora um pouco para acordar, mas
as contas e os posts continuam salvos no Neon.

## Como funciona

- Qualquer pessoa com o link cria conta só com **nick único + senha**, sem e-mail.
- O nick é único no fórum inteiro (não repete, nem mudando maiúsculas).
- Dá pra logar do PC ou do celular e todo mundo vê os mesmos tópicos e posts.
- Senha nunca é salva em texto puro: fica só o hash (PBKDF2 + salt).
- Sem e-mail, **não há recuperação de senha**.
- **A primeira conta criada vira o administrador**: aparece como
  "Administrador" e pode apagar posts e tópicos. Cria a sua conta antes de
  divulgar o link.

## Publicar grátis

### 1. Criar o banco no Neon

1. Cria uma conta no Neon e um projeto novo, por exemplo `dark-forum`.
2. Na tela do projeto, copia a **connection string** (começa com
   `postgresql://`). Prefere a conexão com pooler, se o Neon mostrar essa opção.
3. Guarda essa chave só para você. Não coloca no GitHub, não manda no chat e
   não deixa em print. Ela é a senha do banco.

### 2. Subir o código no GitHub

1. Extrai o ZIP.
2. Cria um repositório no GitHub, por exemplo `dark-forum`. Pode ser privado.
3. Sobe o **conteúdo da pasta `dark-forum`**, de modo que `render.yaml`,
   `Dockerfile` e `server.py` fiquem na raiz do repositório.

### 3. Publicar no Render

1. Cria uma conta no Render usando o GitHub.
2. Clica em **New → Blueprint** e escolhe o repositório.
3. Quando ele pedir `DATABASE_URL`, cola a connection string copiada do Neon.
4. Confere que o plano está como **Free** e clica em **Deploy Blueprint**.
5. Espera ficar **Live** e abre o link `onrender.com`.
6. Cria a sua conta primeiro, antes de divulgar o link, para ela virar admin.

O `render.yaml` desta pasta já pede o plano grátis, sem disco, e deixa a
`DATABASE_URL` para ser preenchida na tela do Render.

## Testar no PC

Sem `DATABASE_URL`, o servidor usa um SQLite local só para teste:

```bash
cd dark-forum
python3 server.py
```

Abre http://localhost:8080

Para testar no PC usando o Neon, instala a dependência e define a variável no
terminal, sem salvar a chave em arquivo do projeto:

```bash
pip install -r requirements.txt
DATABASE_URL="postgresql://..." python3 server.py
```

## Arquivos

- `server.py` — servidor; usa Postgres se houver `DATABASE_URL`, senão SQLite local.
- `requirements.txt` — driver do Postgres.
- `public/index.html` — telas e visual.
- `public/app.js` — lógica da tela.
- `Dockerfile` e `render.yaml` — publicação no Render grátis.

## Limites

- Sem recuperação de senha e sem mensagens privadas.
- Moderação básica: o admin apaga posts e tópicos.
- Os planos grátis têm limites de uso e podem mudar; confere na tela antes de
  confirmar qualquer cobrança.
