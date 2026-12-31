# Deployment and availability

ShelfKnot uses the [Amplify Gen 3 full-stack workflow](https://builder.aws.com/content/3NAOwCCvWFVv6OBDblSEhXcaFDk/how-to-build-and-deploy-a-full-stack-app-with-aws-amplify). The [Amplify configuration](../amplify.jsonc) installs from the lockfile, builds with the Next.js adapter, and enables an Amplify PostgreSQL backend. There is no separate managed sign-in flow for readers.

## Preflight

1. Check the AWS account, authorized role, project region, and plan. When using an AWS project, use its assigned region. An AWS Builder Center profile alone does not provide a cloud project. See [Sign in to a project](https://docs.aws.amazon.com/signin/latest/userguide/sign-in-project.html).
2. Run `npm ci`, `npm run verify`, the browser suite, and `npx @aws-amplifygen3/adapter-nextjs`. Review changes to `migrations/`. Keep local files, credentials, reports, generated demos and private club links outside the upload.
3. The site name comes from `amplify.jsonc`. Check ownership before the first upload. Deploying to an existing name can replace that app and apply migrations. A fork should use its own name.

```sh
aws login --profile shelfknot
export AWS_PROFILE=shelfknot
aws sts get-caller-identity
aws amplifygen3 app list
aws amplifygen3 app get --app shelfknot
```

If the last command reports no such app, verify the region before treating the name as available. The CLI can create the app on first deployment. Never paste identity details, database tokens or environment files into a public issue.

## Preview

```sh
aws amplifygen3 deploy
```

This is an internet-accessible preview with a separate backend branch. Use the exact URL printed by the deployment. Open it in a fresh, signed-out browser. Confirm the home page, fonts, covers, `/?examples=1`, and the story’s positive and negative endings. Open an invitation from a separate browser and check that only its own wishlist is returned. Confirm that the backend is ready, including the migration. Check the invite cookie and the resume path before handing out the site.

## Production

When the project owner approves the reviewed release, `aws amplifygen3 deploy -e production` deploys to production. Repeat the signed-out and multi-browser checks at the production URL. Keep the site accessible during judging. Store the verified public links in the README and competition article.

## Cost and recovery

[AWS Amplify pricing](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html) lists Basic at USD 0 per month with shared service allowances. Some limits can stop service. Additional services such as CloudWatch logs may cost money. The app uses local matching, bundled artwork and local fonts. It needs no paid inference API.

The public demo uses prerendered assets without database requests. [Backend capacity](https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.html) explains the difference between idle compute and a fully paused backend. On Basic, seven inactive days can pause all of an app’s branches. Check `aws amplifygen3 app get --app shelfknot`. If paused for inactivity, use `aws amplifygen3 backend resume` from the checkout and wait for READY. If usage limits caused the pause, first review the limits and available allowances. Verify a real room again after recovery.
