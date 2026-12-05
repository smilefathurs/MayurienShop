---
trigger: always_on
---

# Auto-Commit Workflow Rule

Setiap kali selesai mengeksekusi perubahan kode dari permintaan user:
1. Periksa `git status` untuk memastikan file sensitif (`.env`, `*.db`, `.next/`, `node_modules/`) tetap ter-ignore dan tidak ikut ter-stage.
2. Buat `git commit` dengan pesan commit (conventional commit) yang relevan dan deskriptif terhadap perubahan yang baru dikerjakan.
3. **Jangan lakukan `git push`** kecuali user secara eksplisit meminta untuk push ke remote.
