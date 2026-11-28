#!/bin/bash
# PI-II-TIME-29 - Projeto Integrador II
# Arquivo: database/docker-init.sh
# Autor: Gabriel Costa (@GabrieelCostaa)
# Descrição: Aplica schema.sql e seed.sql na PRIMEIRA subida do container Oracle.
#
#            Existe porque os arquivos .sql colocados em
#            /container-entrypoint-initdb.d seriam executados pelo SYS, conectado
#            ao CDB - e as tabelas da aplicação precisam nascer no schema do
#            usuário pi2, dentro do PDB FREEPDB1. Este script faz essa conexão
#            explicitamente.
#
#            O container interrompe a subida se este script sair com erro, então
#            um schema ou um seed quebrado aparece já no "docker compose up".

set -euo pipefail

USUARIO="${APP_USER:-pi2}"
SENHA="${APP_USER_PASSWORD:-pi2}"
SERVICO="${ORACLE_DATABASE:-FREEPDB1}"

echo "[pi2] Aplicando schema.sql e seed.sql como ${USUARIO}@${SERVICO}..."

# WHENEVER SQLERROR/OSERROR EXIT FAILURE: qualquer erro encerra o sqlplus com
# código diferente de zero, e o `set -e` acima derruba a inicialização.
sqlplus -s -L "${USUARIO}/${SENHA}@//localhost:1521/${SERVICO}" <<'SQL'
WHENEVER SQLERROR EXIT FAILURE
WHENEVER OSERROR EXIT FAILURE
@/sql/schema.sql
@/sql/seed.sql
EXIT SUCCESS
SQL

echo "[pi2] Banco pronto: schema e carga inicial aplicados."
