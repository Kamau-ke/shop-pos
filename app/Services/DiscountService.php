<?php

namespace App\Services;

use App\Enums\DiscountApprovalStatus;
use App\Models\DiscountApproval;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DiscountService
{
    public function __construct(private readonly ActivityLogger $activityLogger) {}

    public function request(User $requester, float $amount, string $reason): DiscountApproval
    {
        if ($amount <= 0 || trim($reason) === '') throw ValidationException::withMessages(['discount' => 'Enter a positive discount amount and a reason.']);

        return DB::transaction(function () use ($requester, $amount, $reason) {
            $approval = DiscountApproval::create(['requested_by' => $requester->id, 'amount' => $amount, 'reason' => $reason, 'status' => DiscountApprovalStatus::Pending]);
            $this->activityLogger->log($requester, 'discount.requested', $approval, null, ['amount' => $amount, 'reason' => $reason]);

            return $approval;
        });
    }

    public function approve(DiscountApproval $approval, User $approver): DiscountApproval
    {
        return $this->setStatus($approval, $approver, DiscountApprovalStatus::Approved);
    }

    public function reject(DiscountApproval $approval, User $approver): DiscountApproval
    {
        return $this->setStatus($approval, $approver, DiscountApprovalStatus::Rejected);
    }

    private function setStatus(DiscountApproval $approval, User $approver, DiscountApprovalStatus $status): DiscountApproval
    {
        return DB::transaction(function () use ($approval, $approver, $status) {
            $approval = DiscountApproval::query()->lockForUpdate()->findOrFail($approval->id);
            if ($approval->status !== DiscountApprovalStatus::Pending || $approval->requested_by === $approver->id) {
                throw ValidationException::withMessages(['approval' => 'Only another staff member can decide a pending discount request.']);
            }
            $before = ['status' => $approval->status->value];
            $approval->update(['approved_by' => $approver->id, 'status' => $status]);
            $this->activityLogger->log($approver, 'discount.'.$status->value, $approval, $before, ['status' => $status->value]);

            return $approval->refresh();
        });
    }
}
