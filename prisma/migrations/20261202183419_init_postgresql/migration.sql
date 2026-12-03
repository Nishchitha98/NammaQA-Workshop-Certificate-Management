-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('STUDENT', 'ADMIN');

-- CreateEnum
CREATE TYPE "RegistrationStatus" AS ENUM ('REGISTERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "WorkshopStatus" AS ENUM ('SCHEDULED', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "users" (
    "user_id" SERIAL NOT NULL,
    "full_name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "phone" VARCHAR(15),
    "password" VARCHAR(255) NOT NULL,
    "college_name" VARCHAR(255),
    "department" VARCHAR(255),
    "current_semester" INTEGER,
    "role" "UserRole" NOT NULL DEFAULT 'STUDENT',
    "is_email_verified" BOOLEAN NOT NULL DEFAULT false,
    "email_verified_at" TIMESTAMP(0),
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "email_otps" (
    "otp_id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "otp_hash" VARCHAR(255) NOT NULL,
    "expires_at" TIMESTAMP(0) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "is_used" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_otps_pkey" PRIMARY KEY ("otp_id")
);

-- CreateTable
CREATE TABLE "workshops" (
    "workshop_id" SERIAL NOT NULL,
    "workshop_name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "workshop_date" DATE NOT NULL,
    "start_time" TIME(0),
    "end_time" TIME(0),
    "venue" VARCHAR(200),
    "organizer" VARCHAR(150),
    "certificate_available_at" TIMESTAMP(0),
    "status" "WorkshopStatus" NOT NULL DEFAULT 'SCHEDULED',
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workshops_pkey" PRIMARY KEY ("workshop_id")
);

-- CreateTable
CREATE TABLE "registrations" (
    "registration_id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "workshop_id" INTEGER NOT NULL,
    "registration_date" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "RegistrationStatus" NOT NULL DEFAULT 'REGISTERED',

    CONSTRAINT "registrations_pkey" PRIMARY KEY ("registration_id")
);

-- CreateTable
CREATE TABLE "certificates" (
    "certificate_id" SERIAL NOT NULL,
    "registration_id" INTEGER NOT NULL,
    "certificate_number" VARCHAR(100) NOT NULL,
    "generation_status" VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    "approval_status" VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    "approved_at" TIMESTAMP(0),
    "approved_by" INTEGER,
    "email_status" VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    "email_attempts" INTEGER NOT NULL DEFAULT 0,
    "email_error" TEXT,
    "email_message_id" VARCHAR(255),
    "email_last_attempt_at" TIMESTAMP(0),
    "generated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "emailed_at" TIMESTAMP(0),

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("certificate_id")
);

-- CreateTable
CREATE TABLE "feedback_questions" (
    "question_id" SERIAL NOT NULL,
    "workshop_id" INTEGER NOT NULL,
    "question_text" VARCHAR(500) NOT NULL,
    "category" VARCHAR(100) NOT NULL DEFAULT 'General',
    "display_order" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL,

    CONSTRAINT "feedback_questions_pkey" PRIMARY KEY ("question_id")
);

-- CreateTable
CREATE TABLE "feedback_submissions" (
    "submission_id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "workshop_id" INTEGER NOT NULL,
    "remarks" TEXT,
    "submitted_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feedback_submissions_pkey" PRIMARY KEY ("submission_id")
);

-- CreateTable
CREATE TABLE "feedback" (
    "feedback_id" SERIAL NOT NULL,
    "submission_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "workshop_id" INTEGER NOT NULL,
    "question_id" INTEGER NOT NULL,
    "question_text_snapshot" VARCHAR(500) NOT NULL,
    "category_snapshot" VARCHAR(100),
    "rating" INTEGER NOT NULL,
    "submitted_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feedback_pkey" PRIMARY KEY ("feedback_id")
);

-- CreateTable
CREATE TABLE "admin_audit_logs" (
    "audit_id" SERIAL NOT NULL,
    "admin_user_id" INTEGER NOT NULL,
    "action" VARCHAR(100) NOT NULL,
    "entity_type" VARCHAR(100),
    "entity_id" INTEGER,
    "details" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("audit_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE INDEX "email_otps_user_id_idx" ON "email_otps"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "registrations_user_id_workshop_id_key" ON "registrations"("user_id", "workshop_id");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_registration_id_key" ON "certificates"("registration_id");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_certificate_number_key" ON "certificates"("certificate_number");

-- CreateIndex
CREATE INDEX "feedback_questions_workshop_id_is_active_display_order_idx" ON "feedback_questions"("workshop_id", "is_active", "display_order");

-- CreateIndex
CREATE INDEX "feedback_submissions_workshop_id_idx" ON "feedback_submissions"("workshop_id");

-- CreateIndex
CREATE UNIQUE INDEX "feedback_submissions_user_id_workshop_id_key" ON "feedback_submissions"("user_id", "workshop_id");

-- CreateIndex
CREATE INDEX "feedback_workshop_id_idx" ON "feedback"("workshop_id");

-- CreateIndex
CREATE INDEX "feedback_question_id_idx" ON "feedback"("question_id");

-- CreateIndex
CREATE UNIQUE INDEX "feedback_submission_id_question_id_key" ON "feedback"("submission_id", "question_id");

-- CreateIndex
CREATE UNIQUE INDEX "feedback_user_id_workshop_id_question_id_key" ON "feedback"("user_id", "workshop_id", "question_id");

-- CreateIndex
CREATE INDEX "admin_audit_logs_admin_user_id_idx" ON "admin_audit_logs"("admin_user_id");

-- CreateIndex
CREATE INDEX "admin_audit_logs_created_at_idx" ON "admin_audit_logs"("created_at");

-- AddForeignKey
ALTER TABLE "email_otps" ADD CONSTRAINT "email_otps_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_workshop_id_fkey" FOREIGN KEY ("workshop_id") REFERENCES "workshops"("workshop_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations"("registration_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_questions" ADD CONSTRAINT "feedback_questions_workshop_id_fkey" FOREIGN KEY ("workshop_id") REFERENCES "workshops"("workshop_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_submissions" ADD CONSTRAINT "feedback_submissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_submissions" ADD CONSTRAINT "feedback_submissions_workshop_id_fkey" FOREIGN KEY ("workshop_id") REFERENCES "workshops"("workshop_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "feedback_submissions"("submission_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_workshop_id_fkey" FOREIGN KEY ("workshop_id") REFERENCES "workshops"("workshop_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "feedback_questions"("question_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
