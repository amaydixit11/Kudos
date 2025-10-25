package token

import (
	"fmt"
	"strconv"

	"github.com/gofiber/fiber/v2"
)

type Handler struct {
	service *Service
}

func NewHandler(service *Service) *Handler {
	return &Handler{service: service}
}

// SpendTokens handles POST /api/v1/tokens/spend
func (h *Handler) SpendTokens(c *fiber.Ctx) error {
	// Get account ID from JWT (set by auth middleware)
	accountID := c.Locals("accountId").(string)

	// Parse request body
	var req SpendTokensRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(ErrorResponse{
			Error:   "Invalid request",
			Message: err.Error(),
		})
	}

	// Override account ID from token
	req.AccountID = accountID

	// Call service
	resp, err := h.service.SpendTokens(c.Context(), &req)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(ErrorResponse{
			Error:   "Failed to spend tokens",
			Message: err.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(resp)
}

// Unlike handles POST /api/v1/tokens/unlike
func (h *Handler) Unlike(c *fiber.Ctx) error {
	accountID := c.Locals("accountId").(string)

	var req UnlikeRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(ErrorResponse{
			Error:   "Invalid request",
			Message: err.Error(),
		})
	}

	req.AccountID = accountID

	resp, err := h.service.Unlike(c.Context(), &req)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(ErrorResponse{
			Error:   "Failed to unlike",
			Message: err.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(resp)
}

// GetBalance handles GET /api/v1/tokens/balance
func (h *Handler) GetBalance(c *fiber.Ctx) error {
	accountID := c.Locals("accountId").(string)

	resp, err := h.service.GetBalance(c.Context(), accountID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(ErrorResponse{
			Error:   "Failed to get balance",
			Message: err.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(resp)
}

// GetTransactionHistory handles GET /api/v1/tokens/transactions
func (h *Handler) GetTransactionHistory(c *fiber.Ctx) error {
	accountID := c.Locals("accountId").(string)

	// Parse query params
	limit, _ := strconv.Atoi(c.Query("limit", "20"))
	offset, _ := strconv.Atoi(c.Query("offset", "0"))

	// Validate limits
	if limit < 1 || limit > 100 {
		limit = 20
	}
	if offset < 0 {
		offset = 0
	}

	resp, err := h.service.GetTransactionHistory(c.Context(), accountID, limit, offset)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(ErrorResponse{
			Error:   "Failed to get transaction history",
			Message: err.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(resp)
}

// GetCommentCost handles GET /api/v1/tokens/comment-cost
func (h *Handler) GetCommentCost(c *fiber.Ctx) error {
	accountID := c.Locals("accountId").(string)

	resp, err := h.service.GetCommentCost(c.Context(), accountID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(ErrorResponse{
			Error:   "Failed to get comment cost",
			Message: err.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(resp)
}

// ChargeForComment handles POST /api/v1/tokens/charge-comment
func (h *Handler) ChargeForComment(c *fiber.Ctx) error {
	accountID := c.Locals("accountId").(string)

	wasFree, err := h.service.ChargeForComment(c.Context(), accountID)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(ErrorResponse{
			Error:   "Failed to charge for comment",
			Message: err.Error(),
		})
	}

	return c.Status(fiber.StatusOK).JSON(fiber.Map{
		"success":  true,
		"was_free": wasFree,
		"message":  fmt.Sprintf("Comment %s", map[bool]string{true: "posted for free", false: "cost 1 token"}[wasFree]),
	})
}

// RegisterRoutes registers all token service routes
func (h *Handler) RegisterRoutes(app *fiber.App) {
	api := app.Group("/api/v1/tokens")

	// All routes require authentication
	api.Post("/spend", h.SpendTokens)
	api.Post("/unlike", h.Unlike)
	api.Get("/balance", h.GetBalance)
	api.Get("/transactions", h.GetTransactionHistory)
	api.Get("/comment-cost", h.GetCommentCost)
	api.Post("/charge-comment", h.ChargeForComment)
}
