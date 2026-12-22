# B02 — Allow dictionary lookups in production

## Read first

- `README.md`: Deployment
- `deploy/infra.yml`: SecurityHeadersPolicy

## Files

- `deploy/infra.yml`
- `README.md`

## Requirements

- Allow `https://api.dictionaryapi.dev` in `connect-src` without broadening other security directives.
- Document that hosting policy changes require a CloudFormation update, not just an app deployment.
- Deploy the hosting update using the stack's existing parameters.
- Verify the live Content Security Policy permits dictionary requests and the API responds successfully.

## Verify

- `aws cloudformation validate-template --region us-east-1 --template-body file://deploy/infra.yml`
- `curl -sSI --max-time 20 https://word-vista.cody-roof.com/`
- `curl -sS --fail --max-time 20 https://api.dictionaryapi.dev/api/v2/entries/en/star`
