#!/usr/bin/env bash
# Backup do Intervo em produção: o banco (pg_dump em formato custom) e a pasta de anexos (tar.gz),
# com a mesma data no nome. Roda no servidor, na pasta do projeto, contra o docker-compose.prod.yml.
#
#   BACKUP_DIR       onde guardar (padrão: ./backups)
#   BACKUP_RETENCAO  quantos backups manter (padrão: 14)
#   COMPOSE_FILE     arquivo do Compose (padrão: docker-compose.prod.yml)
#   POSTGRES_USER, POSTGRES_DB  os mesmos do docker-compose.prod.yml (padrão: intervo)
#   ANEXOS_S3_BUCKET  definida quando os anexos estão num bucket: grava só o banco, e o bucket cuida dos anexos
#
# Restauração: ver "Backup e restauração" no README.
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
BACKUP_RETENCAO="${BACKUP_RETENCAO:-14}"
export COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
USUARIO="${POSTGRES_USER:-intervo}"
BANCO="${POSTGRES_DB:-intervo}"

if ! [[ "$BACKUP_RETENCAO" =~ ^[1-9][0-9]*$ ]]; then
  echo "BACKUP_RETENCAO precisa ser um número inteiro maior que zero." >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"
carimbo="$(date +%Y-%m-%d_%H%M%S)"
dump="$BACKUP_DIR/intervo_${carimbo}.dump"
anexos="$BACKUP_DIR/intervo_${carimbo}_anexos.tar.gz"
if [[ -e "$dump" || -e "$anexos" ]]; then
  echo "Já existe um backup com o nome intervo_${carimbo}; tente de novo em um segundo." >&2
  exit 1
fi

# Arquivos parciais com outro nome: uma falha no meio não deixa um backup incompleto
# que pareça bom, nem entra na contagem da retenção.
trap 'rm -f "$dump.parcial" "$anexos.parcial"' EXIT

# O banco antes dos anexos: anexos nunca são apagados, então todo anexo que o dump
# conhece já está no disco quando o tar começa.
docker compose exec -T banco pg_dump -U "$USUARIO" -d "$BANCO" -Fc > "$dump.parcial"
if [[ -z "${ANEXOS_S3_BUCKET:-}" ]]; then
  docker compose exec -T app tar -C /app/dados -czf - anexos > "$anexos.parcial"
fi

# um dump custom válido é legível pelo pg_restore; confere antes de aceitar
docker compose exec -T banco pg_restore --list < "$dump.parcial" > /dev/null
mv "$dump.parcial" "$dump"
if [[ -z "${ANEXOS_S3_BUCKET:-}" ]]; then
  mv "$anexos.parcial" "$anexos"
  echo "Backup gravado: $dump e $anexos"
else
  echo "Backup gravado: $dump (anexos no bucket $ANEXOS_S3_BUCKET)"
fi

# Retenção: mantém os N mais recentes (os nomes ordenam por data) e apaga só depois do novo estar pronto.
ls -1 "$BACKUP_DIR"/intervo_*.dump | sort -r | tail -n +"$((BACKUP_RETENCAO + 1))" | while read -r antigo; do
  rm -f "$antigo" "${antigo%.dump}_anexos.tar.gz"
  echo "Removido backup antigo: $antigo"
done
