<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['shop_id', 'name', 'email', 'phone', 'role', 'role_id', 'active', 'password', 'pin', 'must_change_password', 'theme'])]
#[Hidden(['password', 'remember_token', 'pin'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'pin' => 'hashed',
            'active' => 'boolean',
            'must_change_password' => 'boolean',
        ];
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(shop::class);
    }

    public function ownerships(): HasMany
    {
        return $this->hasMany(Owner::class);
    }

    public function ownedShops(): BelongsToMany
    {
        return $this->belongsToMany(shop::class, 'owners')->withTimestamps();
    }

    public function sales(): HasMany
    {
        return $this->hasMany(Sale::class, 'cashier_id');
    }

    public function stockMovements(): HasMany
    {
        return $this->hasMany(StockMovement::class, 'created_by');
    }

    public function roleRecord(): BelongsTo { return $this->belongsTo(Role::class, 'role_id'); }

    public function isAdmin(): bool
    {
        return $this->role === 'owner' || $this->roleRecord?->name === 'Admin';
    }

    public function canViewCosts(): bool
    {
        return $this->isAdmin()
            || array_intersect(['products.create', 'products.edit', 'stock.receive', 'stock.adjust', 'reports.view'], $this->permissionCodes()) !== [];
    }

    public function permissionCodes(): array
    {
        return once(fn () => $this->roleRecord?->permissions()->pluck('code')->all() ?? []);
    }

    public function shifts(): HasMany { return $this->hasMany(Shift::class, 'cashier_id'); }
    public function activityLogs(): HasMany { return $this->hasMany(ActivityLog::class); }
}
