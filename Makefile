# sostarko.me — developer tasks
# Run `make` or `make help` to see everything.
#
# Most database targets accept ENV=local (default) or ENV=remote, e.g.
#   make seed ENV=remote
#   make password ENV=remote

SHELL        := /bin/bash
.DEFAULT_GOAL := help

WRANGLER     := npx wrangler
DB_NAME      := sostarko-me
DB_BINDING   := DB
ENV          ?= local
PORT         ?= 8787

ifeq ($(ENV),remote)
  D1_FLAG := --remote
else
  D1_FLAG := --local
endif

.PHONY: help install setup dev test check login whoami \
        db-create db-list migrate migrate-local migrate-remote migrations-list migration-new \
        seed seed-local seed-remote reset-local password password-set db-query \
        deploy deploy-only tail icons clean

## —— General ————————————————————————————————————————————————
help: ## Show this help
	@printf "\n\033[1msostarko.me\033[0m — make targets\n\n"
	@awk 'BEGIN {FS = ":.*##"} /^## /{printf "\n\033[2m%s\033[0m\n", substr($$0,4)} /^[a-zA-Z0-9_-]+:.*##/ {printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@printf "\n  Variables: ENV=local|remote (default local), PORT=8787, NAME=<migration name>, PASSWORD=<pw>, SQL=<query>\n\n"

install: ## Install dependencies (Wrangler)
	npm install

setup: install migrate-local seed-local password ## One-shot local setup: install, migrate, seed, generate admin password
	@echo "✔ Local setup complete. Run 'make dev' and open http://localhost:$(PORT)"

dev: ## Start local dev server (http://localhost:8787, admin at /admin)
	$(WRANGLER) dev --port $(PORT)

test: ## Run unit tests (node:test)
	npm test

check: ## Syntax check + Wrangler dry-run build
	node --check src/index.js
	$(WRANGLER) deploy --dry-run --outdir .wrangler/dry-run

login: ## Log in to Cloudflare (opens browser)
	$(WRANGLER) login

whoami: ## Show the Cloudflare account Wrangler uses
	$(WRANGLER) whoami

## —— Database (Cloudflare D1) ————————————————————————————————
db-create: ## Create the D1 database (copy the database_id into wrangler.jsonc)
	$(WRANGLER) d1 create $(DB_NAME)

db-list: ## List D1 databases in your account
	$(WRANGLER) d1 list

migrate: ## Apply migrations (ENV=local|remote)
	$(WRANGLER) d1 migrations apply $(DB_BINDING) $(D1_FLAG)

migrate-local: ## Apply migrations to the local D1
	$(MAKE) migrate ENV=local

migrate-remote: ## Apply migrations to the production D1
	$(MAKE) migrate ENV=remote

migrations-list: ## List applied/pending migrations (ENV=local|remote)
	$(WRANGLER) d1 migrations list $(DB_BINDING) $(D1_FLAG)

migration-new: ## Create a new migration file: make migration-new NAME=add_something
	@test -n "$(NAME)" || (echo "Usage: make migration-new NAME=description" && exit 1)
	$(WRANGLER) d1 migrations create $(DB_BINDING) $(NAME)

seed: ## Load seed data — replaces categories & links (ENV=local|remote)
	$(WRANGLER) d1 execute $(DB_BINDING) $(D1_FLAG) --file=seed/seed.sql

seed-local: ## Load seed data into the local D1
	$(MAKE) seed ENV=local

seed-remote: ## Load seed data into production D1 (overwrites content!)
	@read -p "This REPLACES all categories and links in production. Continue? [y/N] " a; [ "$$a" = "y" ] || exit 1
	$(MAKE) seed ENV=remote

reset-local: ## Wipe the local D1 state and rebuild it (migrate + seed + password)
	rm -rf .wrangler/state
	$(MAKE) migrate-local seed-local password

db-query: ## Run SQL: make db-query SQL="SELECT * FROM links" (ENV=local|remote)
	@test -n "$(SQL)" || (echo 'Usage: make db-query SQL="SELECT ..."' && exit 1)
	$(WRANGLER) d1 execute $(DB_BINDING) $(D1_FLAG) --command "$(SQL)"

## —— Admin ——————————————————————————————————————————————————
password: ## Generate a random admin password and store its hash (ENV=local|remote)
	node scripts/generate-password.mjs $(if $(filter remote,$(ENV)),--remote,)

password-set: ## Set your own admin password: make password-set PASSWORD='…' (ENV=local|remote)
	@test -n "$(PASSWORD)" || (echo "Usage: make password-set PASSWORD='your-long-password'" && exit 1)
	ADMIN_PASSWORD='$(PASSWORD)' node scripts/generate-password.mjs $(if $(filter remote,$(ENV)),--remote,)

## —— Deploy ————————————————————————————————————————————————
deploy: test migrate-remote deploy-only ## Test, migrate production D1, then deploy the Worker

deploy-only: ## Deploy the Worker without running migrations
	$(WRANGLER) deploy

tail: ## Stream production logs
	$(WRANGLER) tail

## —— Assets ————————————————————————————————————————————————
icons: ## Re-render PNG icons + OG image from SVG sources (needs rsvg-convert)
	./scripts/build-icons.sh

clean: ## Remove build output and local D1 state
	rm -rf .wrangler node_modules/.cache
