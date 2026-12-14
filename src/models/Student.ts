import mongoose, { Document, Schema, Types } from "mongoose";

export interface IStudent extends Document {
  admissionNumber: string;
  rollNumber?: number | null;
  name: string;
  nameMalayalam?: string;
  phone?: string;
  dateOfBirth?: Date;
  gender: "MALE" | "FEMALE";
  address?: string;

  parentId: Types.ObjectId;
  classId: Types.ObjectId;
  academicYearId: Types.ObjectId;

  admissionDate: Date;
  isActive: boolean;

  createdAt: Date;
  updatedAt: Date;
}

const studentSchema = new Schema<IStudent>(
  {
    admissionNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    rollNumber: {
      type: Number,
      default: null,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    nameMalayalam: {
      type: String,
      trim: true,
    },

    phone: {
      type: String,
      trim: true,
    },

    dateOfBirth: {
      type: Date,
    },

    gender: {
      type: String,
      enum: ["MALE", "FEMALE"],
      required: true,
    },

    address: {
      type: String,
      trim: true,
    },

    parentId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    classId: {
      type: Schema.Types.ObjectId,
      ref: "Class",
      required: true,
    },

    academicYearId: {
      type: Schema.Types.ObjectId,
      ref: "AcademicYear",
      required: true,
    },

    admissionDate: {
      type: Date,
      default: Date.now,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Query performance indexes
studentSchema.index({ classId: 1, isActive: 1, rollNumber: 1 });
studentSchema.index({ parentId: 1, isActive: 1 });
studentSchema.index({ isActive: 1, name: 1 });

// Class-specific unique index for non-null roll numbers
studentSchema.index(
  { classId: 1, rollNumber: 1 },
  {
    unique: true,
    partialFilterExpression: {
      rollNumber: { $type: "number" },
      isActive: true,
    },
  }
);

const Student = mongoose.model<IStudent>("Student", studentSchema);

export default Student;