# Bot de download de mídias do Discord

Baixa todas as mídias (anexos) de um canal e o ícone do servidor.

## Configuração

1. Crie um bot em https://discord.com/developers/applications
2. Na aba **Bot**, ative **Message Content Intent**.
3. Convide o bot ao servidor com as permissões **Ver canais** e **Ler histórico de mensagens**.
4. Instale e rode:

```bash
pip install -r requirements.txt
export DISCORD_TOKEN="seu_token_aqui"
python bot.py
```

## Uso

- `!baixar` — baixa as mídias do canal atual
- `!baixar #canal` — baixa as mídias de outro canal

Só quem tem permissão **Gerenciar Mensagens** pode usar o comando.

Os arquivos vão para `downloads/<servidor>/<canal>/`, e o ícone em `downloads/<servidor>/icone_servidor.png`.
Mude a pasta com a variável `PASTA_DOWNLOADS`.
