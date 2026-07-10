/**
 * PM2 Ecosystem Configuration — Corior API
 *
 * Usage:
 *   pm2 start ecosystem.config.js          → Start in production
 *   pm2 restart corior-api                 → Restart
 *   pm2 stop corior-api                    → Stop
 *   pm2 logs corior-api                    → View logs
 *   pm2 monit                              → Real-time monitoring dashboard
 *   pm2 startup                            → Auto-start on system boot
 *   pm2 save                               → Save current process list
 */
module.exports = {
  apps: [
    {
      // ── Identity ──────────────────────────────────
      name: 'corior-api',
      script: 'server.js',
      cwd: './',

      // ── Mode ─────────────────────────────────────
      // 'cluster' mode uses all CPU cores for load balancing.
      // Change to 1 for single-core / low-RAM environments.
      instances: 'max',
      exec_mode: 'cluster',

      // ── Environment ───────────────────────────────
      env: {
        NODE_ENV: 'development',
        PORT: 5000
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 5000
      },

      // ── Restart Policy ────────────────────────────
      autorestart: true,          // Restart on crash
      watch: false,               // Don't watch files in prod (use deploy pipeline)
      max_memory_restart: '500M', // Restart if RAM exceeds 500MB

      // ── Logging ───────────────────────────────────
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      out_file: './logs/out.log',
      error_file: './logs/error.log',
      merge_logs: true,

      // ── Graceful Shutdown ─────────────────────────
      kill_timeout: 10000,        // 10s to finish in-flight requests
      listen_timeout: 8000,       // 8s for server to start listening
      shutdown_with_message: true,

      // ── Source Maps ───────────────────────────────
      source_map_support: false,

      // ── Exponential Backoff on Crash ──────────────
      exp_backoff_restart_delay: 100, // ms — increases on repeated crashes
    }
  ],

  // ── Deploy Configuration (optional, for CI/CD) ─────
  deploy: {
    production: {
      user: 'deploy',
      host: 'your-server-ip',
      ref: 'origin/main',
      repo: 'git@github.com:yourname/corior.git',
      path: '/var/www/corior',
      'post-deploy': 'npm install && pm2 reload ecosystem.config.js --env production'
    }
  }
};
