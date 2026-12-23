- Node.js (версія 18 або новіша)
- Python 3.12
- PostgreSQL (служба запущена на порту 5432)

Запуск AI-сервісу (Python / FastAPI)
# 1. Перехід у папку сервісу
cd ai-service
# 2. Створення віртуального середовища під Python 3.12
py -3.12 -m venv venv
# 3. Активація середовища
venv\Scripts\activate
# 4. Встановлення залежностей (torch, numpy, fastapi)
pip install -r requirements.txt
# 5. Запуск AI сервера
python -m uvicorn main:app --reload

Запуск Backend (Node.js / Prisma)
# 1. Перехід у папку бекенду
cd backend
# 2. Встановлення залежностей Node.js
npm install
# 3. Створення бази даних та таблиць у PostgreSQL
npx prisma migrate dev
# 4. Запуск бекенд-сервера
npm run dev

Запуск Frontend (React)
# 1. Перехід у папку фронтенду
cd frontend
# 2. Встановлення залежностей
npm install
# 3. Запуск клієнтського інтерфейсу
npm run dev

Запуску:
Перевірити, що PostgreSQL запущено.
У Терміналі 1 (ai-service): venv\Scripts\activate ➔ python -m uvicorn main:app --reload
У Терміналі 2 (backend): npm run dev
У Терміналі 3 (frontend): npm run dev