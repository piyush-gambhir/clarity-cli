.PHONY: build test vet install docs
build test vet install docs:
	$(MAKE) -C cli-go $@

.PHONY: web-dev web-build web-check
web-dev:
	cd web && npm run dev
web-build:
	cd web && node build.mjs
web-check:
	cd web && node --check public/site.js && node build.mjs
