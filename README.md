# Cardápio Digital — Protótipo Funcional

Protótipo funcional de cardápio digital com painel administrativo, usando
HTML/CSS/JS puro + Supabase (banco de dados, autenticação e storage) +
Vercel (hospedagem).

Visual propositalmente **neutro** (wireframe de alta fidelidade, placeholders
cinza), pronto para receber uma identidade visual personalizada depois.

---

## 1. Estrutura de pastas

```
cardapio-digital/
├── config.example.js      # modelo das credenciais do Supabase (versionar)
├── config.js               # credenciais reais (NÃO versionar — crie localmente)
├── .env.example             # referência das variáveis necessárias
├── .gitignore
├── vercel.json
├── sql/
│   └── schema.sql           # script completo do banco (tabelas + RLS + storage)
├── public/                  # CARDÁPIO PÚBLICO (acessado via QR Code)
│   ├── index.html
│   ├── css/styles.css
│   └── js/
│       ├── supabase-client.js
│       └── menu.js
└── admin/                   # PAINEL ADMINISTRATIVO (rota /admin)
    ├── index.html            # login
    ├── dashboard.html
    ├── products.html
    ├── categories.html
    ├── settings.html
    ├── css/admin.css
    └── js/
        ├── supabase-client.js
        ├── auth-guard.js
        ├── admin-login.js
        ├── admin-dashboard.js
        ├── admin-products.js
        ├── admin-categories.js
        └── admin-settings.js
```

---

## 2. Configurar o Supabase

### 2.1. Criar o projeto
1. Acesse [supabase.com](https://supabase.com) e crie um novo projeto.
2. Anote a **Project URL** e a **anon public key**, em
   `Project Settings > API`.

### 2.2. Rodar o script SQL
1. Abra `SQL Editor` no painel do Supabase.
2. Cole todo o conteúdo de `sql/schema.sql` e execute.
3. O script cria:
   - Tabelas `establishment_info`, `categories`, `products`.
   - Políticas de **Row Level Security** (RLS): leitura pública, escrita
     somente para usuários autenticados.
   - Dois buckets de Storage: `product-images` e `establishment-images`,
     ambos públicos para leitura.
   - Produtos e categorias de demonstração (genéricos, conforme pedido).

Isso cobre o item "SQL completo para criação das tabelas e políticas de
segurança" do escopo do projeto.

### 2.3. Criar o primeiro administrador
O painel não tem tela de cadastro pública (por segurança). Crie o usuário
diretamente no Supabase:

1. No painel do Supabase, vá em `Authentication > Users`.
2. Clique em `Add user` → `Create new user`.
3. Preencha e-mail e senha e marque **Auto Confirm User**.
4. Pronto — esse e-mail/senha já pode logar em `/admin`.

Qualquer usuário autenticado é tratado como administrador (não há cadastro
público de contas, então isso é seguro para um único proprietário). Se no
futuro houver mais de um administrador, basta criar mais usuários da mesma
forma.

---

## 3. Configurar as credenciais no projeto

Este projeto é **estático** (sem build step), então as variáveis de
ambiente não são injetadas automaticamente pelo navegador. Em vez disso:

1. Duplique `config.example.js` e renomeie a cópia para `config.js`
   (na raiz do projeto).
2. Preencha com a URL e a anon key do seu projeto Supabase:

```js
window.SUPABASE_CONFIG = {
  url: "https://seu-projeto.supabase.co",
  anonKey: "sua-anon-key-publica",
};
```

3. `config.js` já está no `.gitignore` — ele não deve ser commitado com as
   credenciais reais. Em produção, se preferir, você pode preencher
   `config.js` diretamente no deploy da Vercel (ou usar o próprio arquivo,
   já que a anon key é segura para ficar pública — a segurança real vem
   das políticas RLS do banco).
4. **Nunca** use a `service_role key` neste arquivo — apenas a `anon key`.

---

## 4. Rodar localmente

Como é um projeto estático, basta servir os arquivos com qualquer servidor
HTTP simples (não pode ser aberto com `file://` por causa de CORS/módulos).

Com Node.js instalado:

```bash
npx serve .
```

Ou com Python:

```bash
python3 -m http.server 8080
```

Depois acesse:
- Cardápio público: `http://localhost:8080/public/`
- Painel administrativo: `http://localhost:8080/admin/`

---

## 5. Publicar na Vercel

1. Suba o projeto para um repositório Git (GitHub, GitLab, etc.) — lembre-se
   que `config.js` está no `.gitignore`.
2. Na Vercel, importe o repositório. Como é um site estático, não é
   necessário configurar build command nem output directory.
3. Antes do deploy, adicione o arquivo `config.js` de alguma forma (duas
   opções):
   - Opção simples: remova `config.js` do `.gitignore` apenas neste projeto
     e versione-o com a anon key (ela é segura para ser pública).
   - Opção mais cautelosa: adicione um passo de build que gera `config.js`
     a partir das variáveis de ambiente da Vercel (`SUPABASE_URL`,
     `SUPABASE_ANON_KEY`) antes do deploy.
4. Finalize o deploy. A Vercel servirá automaticamente:
   - `/` ou `/public/` → cardápio público (ajuste conforme preferir o
     domínio raiz; veja a observação abaixo).
   - `/admin` → painel administrativo (login).

### Observação sobre a rota raiz
Por padrão, com arquivos estáticos, a Vercel não redireciona `/` para
`/public/index.html` automaticamente. Escolha uma das opções:
- Gerar o QR Code apontando direto para `https://seudominio.com/public/`.
- Ou adicionar um redirect em `vercel.json`, por exemplo:

```json
{
  "cleanUrls": true,
  "redirects": [
    { "source": "/", "destination": "/public/" }
  ]
}
```

---

## 6. Fluxo de uso do painel administrativo

- **Login** (`/admin`): e-mail e senha cadastrados no Supabase Auth.
- **Dashboard**: contadores reais de produtos/categorias e atalhos.
- **Produtos**: listagem agrupada por categoria, com busca de foto,
  nome, descrição, preço, disponibilidade e ações de editar/excluir
  (com confirmação). Criar/editar produto inclui upload de imagem
  (galeria do celular ou arquivos do computador) para o Supabase Storage.
- **Categorias**: criar, renomear, reordenar (setas ▲▼) e excluir. Ao
  excluir uma categoria com produtos vinculados, os produtos NÃO são
  excluídos — ficam sem categoria e podem ser reatribuídos na tela de
  Produtos.
- **Estabelecimento**: editar nome, logotipo, banner, Instagram, telefone
  e endereço — tudo refletido automaticamente no cardápio público.

Tudo o que é salvo no painel é lido em tempo real pelo cardápio público na
próxima vez que a página for carregada (o Supabase é a única fonte de
dados; não há conteúdo fixo no HTML).

---

## 7. Checklist de testes antes de considerar pronto

- [ ] Login no painel com o usuário criado no Supabase.
- [ ] Dashboard mostra contadores corretos.
- [ ] Criar categoria nova → aparece na navegação do cardápio público.
- [ ] Adicionar produto com foto → aparece na categoria correta no
      cardápio público.
- [ ] Editar nome/descrição/preço/foto de um produto → atualizado no
      cardápio público.
- [ ] Marcar produto como indisponível → some do cardápio público, mas
      continua visível (e editável) no painel.
- [ ] Excluir um produto → desaparece do cardápio público.
- [ ] Reordenar categorias → ordem muda no cardápio público.
- [ ] Editar nome do estabelecimento, Instagram, banner e logo → refletido
      no cabeçalho, banner, rodapé e botões de Instagram do cardápio.
- [ ] Testar login/logout e confirmar que páginas do `/admin` redirecionam
      para o login quando deslogado.
- [ ] Testar em um smartphone real (ou modo responsivo do navegador),
      incluindo upload de foto pela galeria do celular.

---

## 8. Solução de problemas comuns

Se o cardápio mostrar "Não foi possível carregar o cardápio agora", abra o
console do navegador (F12 → Console/Network) e veja a mensagem exata. O
`menu.js` agora exibe um "Detalhe técnico" embaixo da mensagem de erro, e os
casos mais comuns são:

| Mensagem no console | Causa provável | Como resolver |
|---|---|---|
| `Failed to fetch` | URL errada em `config.js`, ou sem internet | Confira se a URL começa com `https://` e não tem espaço/aspas sobrando |
| Status `401` / `Invalid API key` | A chave em `config.js` não é desse projeto, ou está incompleta | Copie novamente a URL e a key em Project Settings > API, com cuidado para não cortar nenhum caractere |
| `relation "public.products" does not exist` | O `sql/schema.sql` não foi executado (ou foi executado em outro projeto) | Abra o SQL Editor do projeto certo e rode o script inteiro novamente |
| `permission denied for table products` (código `42501`) | Faltam os GRANTs/policies de leitura | Rode novamente o `sql/schema.sql` atualizado (ele agora inclui GRANTs explícitos) |
| Nada aparece no console, mas a tela fica em "Carregando..." | O script da CDN (`cdn.jsdelivr.net`) não carregou | Verifique bloqueadores de anúncio/firewall, ou teste em outra rede |

Depois de corrigir, dê um refresh "forçado" (Ctrl+Shift+R) para não pegar
versão em cache do `config.js` antigo.

---

## 9. Próximos passos (fora do escopo deste protótipo)

- Aplicar identidade visual definitiva (cores, tipografia, logotipo real).
- Gerar o QR Code apontando para a URL pública do cardápio.
- Adicionar compressão/redimensionamento de imagens antes do upload.
- Suporte a mais de um administrador com papéis diferentes, se necessário.
